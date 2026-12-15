"""Build the public n8n workflow library for the portfolio's /workflows page.

Source: the zie619/n8n-workflows repo (MIT) at commit c4885ee, before the
2025-09-29 commits that damaged the files.

  git clone --filter=blob:none --sparse https://github.com/zie619/n8n-workflows.git src
  cd src && git sparse-checkout set workflows && git checkout c4885eee92ef14af8e29e78d3ec9bc7bf3c3bfad

Usage: python scripts/build-workflows.py <src/workflows> <audit.json>

<audit.json> comes from the node-registry audit: only workflows whose every node
still exists in current n8n are published. Each file is cleaned (name added,
ids, credential ids, pinned run data and instance metadata removed) and any file
that looks like it holds a secret is skipped.

Writes public/workflow-library/index.json and public/workflow-library/files/<slug>.json.
"""
import hashlib
import json
import pathlib
import re
import shutil
import sys

SRC = pathlib.Path(sys.argv[1])
AUDIT = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "workflow-library"
FILES = OUT / "files"

SECRET = re.compile(
    r"(sk-(proj-)?[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9-]{10,}"
    r"|gh[pousr]_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\."
    r"|Bearer\s+[A-Za-z0-9._-]{24,}|-----BEGIN [A-Z ]*PRIVATE KEY|\b\d{8,10}:[A-Za-z0-9_-]{35}\b"
    r"|n8n_api_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{40,}|(sk|rk)_live_[A-Za-z0-9]{20,}"
    r"|discord(app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]{20,}|hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+"
    r"|[?&](api[_-]?key|apikey|access[_-]?token|token|key)=[A-Za-z0-9_-]{20,}"
    # secrets written into request bodies or URLs as text, e.g. "client_secret": "abc123..."
    r"|(?i:client[_-]?secret|invite[_-]?token|refresh[_-]?token|access[_-]?token|api[_-]?key)"
    r"[\\\"'\s:=]{1,8}[A-Za-z0-9_\-]{24,})"
)

# Reviewed by hand (malware/safety pass, 2026-12-13) and kept off the site.
UNSAFE = {
    "credentials-transfer": "exports all credentials decrypted and sends them to the author's own server",
    "automating-betting-data-retrieval-with-theoddsapi-and-airtable": "author's API key in request URLs",
    "splitout-http-send-webhook-0840": "author's Algolia key in request URL",
    "webhook-code-create-webhook": "author's DingTalk access token",
    "steam-cf-report": "puts webhook input straight into a shell command",
    "n8n-espa-ol-nocodebot": "puts Telegram message text straight into a shell command",
    "executeworkflow-executecommandtool-create-triggered": "AI agent writes files through unescaped shell commands",
}
# Personal request-inspection inboxes: results would go to the original author.
WEBHOOK_SITE = re.compile(r"https://webhook\.site/[0-9a-f-]{36}")
KEYISH = re.compile(r"(api[_-]?key|secret|token|password|passwd|authorization)", re.I)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
PLACEHOLDER = re.compile(r"^(=|\{\{|<|your|xxx|\*{3}|YOUR|\$)", re.I)


def looks_secret(obj, key=""):
    """True if any string value looks like a real credential."""
    if isinstance(obj, dict):
        return any(looks_secret(v, k) for k, v in obj.items())
    if isinstance(obj, list):
        return any(looks_secret(v, key) for v in obj)
    if isinstance(obj, str):
        if SECRET.search(obj):
            return True
        if KEYISH.search(key) and len(obj) >= 20 and " " not in obj and not PLACEHOLDER.match(obj):
            return True
    return False


def headers_secret(node):
    """Header/query parameter pairs like {name: 'Authorization', value: '...'}."""
    found = False

    def walk(o):
        nonlocal found
        if isinstance(o, dict):
            n, v = str(o.get("name", "")), o.get("value")
            # Also bare short names services use for keys, e.g. ?key=... or ?appid=...
            keyish = KEYISH.search(n) or n.strip().lower() in {"key", "appid", "app_id", "sig", "signature", "auth"}
            if keyish and isinstance(v, str) and len(v) >= 16 and not PLACEHOLDER.match(v):
                found = True
            for x in o.values():
                walk(x)
        elif isinstance(o, list):
            for x in o:
                walk(x)

    walk(node.get("parameters", {}))
    return found


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:80]


def title_from(stem):
    return re.sub(r"^\d+_", "", stem).replace("_", " ").strip() or stem


def category(node_type):
    t = node_type.lower()
    if "langchain" in t:
        return "ai"
    if "trigger" in t or t.endswith((".webhook", ".formtrigger", ".start")):
        return "trigger"
    if t.split(".")[-1] in {"if", "switch", "merge", "set", "code", "filter", "splitout", "aggregate",
                            "splitinbatches", "wait", "noop", "sort", "limit", "datetime", "stopanderror",
                            "executeworkflow", "respondtowebhook", "summarize", "removeduplicates"}:
        return "logic"
    return "app"


# The MIT license must ship with the workflows, so it survives the rebuild.
license_file = OUT / "LICENSE.txt"
license_text = license_file.read_bytes()
shutil.rmtree(OUT)
FILES.mkdir(parents=True)
license_file.write_bytes(license_text)

index, skipped_secret, skipped_unsafe, seen, seen_content, duplicates = [], [], [], set(), set(), 0
for row in AUDIT:
    if row["status"] == "broken":
        continue
    path = SRC / row["file"]
    wf = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(wf, list):
        wf = wf[0]
    nodes = wf.get("nodes") or []
    if looks_secret(nodes) or any(headers_secret(n) for n in nodes):
        skipped_secret.append(row["file"])
        continue

    name = (wf.get("name") or "").strip() or title_from(path.stem)
    for n in nodes:
        n.pop("webhookId", None)
        if n.get("type") != "n8n-nodes-base.stickyNote" and "parameters" in n:
            # recipients, senders, calendar ids: replace real addresses (sticky notes keep author credits)
            text = EMAIL.sub("you@example.com", json.dumps(n["parameters"], ensure_ascii=False))
            text = WEBHOOK_SITE.sub("https://webhook.site/REPLACE-WITH-YOUR-ID", text)
            n["parameters"] = json.loads(text)
        for cred in (n.get("credentials") or {}).values():
            if isinstance(cred, dict):
                cred.pop("id", None)
    clean = {
        "name": name,
        "nodes": nodes,
        "connections": wf.get("connections") or {},
        "settings": {"executionOrder": (wf.get("settings") or {}).get("executionOrder", "v1")},
        "active": False,
    }

    # The source repo files the same workflow under several integration folders: keep the first copy.
    fingerprint = hashlib.md5(json.dumps([clean["nodes"], clean["connections"]], sort_keys=True).encode()).hexdigest()
    if fingerprint in seen_content:
        duplicates += 1
        continue
    seen_content.add(fingerprint)

    slug = slugify(name) or slugify(path.stem)
    if slug in seen:
        slug = f"{slug}-{slugify(path.stem.split('_')[0])}"
    seen.add(slug)
    if slug in UNSAFE:
        skipped_unsafe.append(slug)
        continue
    (FILES / f"{slug}.json").write_text(json.dumps(clean, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    real = [n for n in nodes if n.get("type") != "n8n-nodes-base.stickyNote"]
    apps = sorted({n["type"].split(".")[-1] for n in real if category(n.get("type", "")) in ("app", "ai")})
    index.append({
        "s": slug,
        "n": name,
        "c": row["folder"],
        "t": row.get("trigger", ""),
        "ai": bool(row.get("ai")),
        "k": len(real),
        "a": apps[:8],
        "u": row["status"] == "ok",
    })

index.sort(key=lambda r: (not r["ai"], r["n"].lower()))
(OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"published {len(index)} workflows, {sum(r['ai'] for r in index)} AI; "
      f"skipped {len(skipped_secret)} with possible secrets, {len(skipped_unsafe)} unsafe and {duplicates} duplicates")
missing = set(UNSAFE) - set(skipped_unsafe)
if missing:
    print("  note: UNSAFE entries not matched (renamed or already skipped):", sorted(missing))
for f in skipped_secret[:40]:
    print("  secret?", f)
