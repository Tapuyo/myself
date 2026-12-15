import type { Requirement, Workflow, WorkflowNode } from "./workflow";

function node(
  id: string,
  type: WorkflowNode["type"],
  label: string,
  description: string,
  extra: Partial<Pick<WorkflowNode, "inputs" | "outputs" | "rules" | "notes">> = {},
): WorkflowNode {
  return { id, type, label, description, inputs: [], outputs: [], rules: [], notes: "", ...extra };
}

/** A finished example: an AI assistant that takes hotel room bookings over chat. */
export const HOTEL_EXAMPLE: { workflow: Workflow; requirements: Requirement[] } = {
  workflow: {
    nodes: [
      node("guest_message", "start", "Guest sends a message", "A guest writes on WhatsApp or the website chat.", {
        outputs: ["Message text", "Guest phone or chat id"],
      }),
      node("understand_request", "ai_task", "Understand the request", "The AI reads the message and works out what the guest wants.", {
        inputs: ["Message text"],
        outputs: ["Intent (booking, question, other)", "Dates", "Number of guests"],
      }),
      node("is_booking", "decision", "Is it a booking?", "Route booking requests to the booking flow."),
      node("answer_question", "ai_task", "Answer the question", "Answer from the hotel FAQ (check-in times, parking, breakfast).", {
        inputs: ["FAQ document"],
        rules: ["Never invent prices or policies that aren't in the FAQ"],
      }),
      node("collect_details", "user_input", "Collect missing details", "Ask for anything missing: dates, guests, room type, name.", {
        outputs: ["Check-in date", "Check-out date", "Guests", "Room type", "Full name"],
        rules: ["Ask one question at a time"],
      }),
      node("check_availability", "external_service", "Check availability", "Look up free rooms in the booking system.", {
        inputs: ["Dates", "Room type"],
        outputs: ["Available rooms", "Price per night"],
      }),
      node("rooms_available", "decision", "Room available?", "Continue if a matching room is free."),
      node("offer_alternatives", "ai_task", "Offer alternatives", "Suggest other dates or room types that are free."),
      node("confirm_quote", "user_input", "Guest confirms the price", "Show the total price and ask the guest to confirm."),
      node("staff_approval", "approval", "Front desk approves", "Staff check group bookings or special requests.", {
        rules: ["Only needed for 4+ rooms or special requests"],
      }),
      node("save_booking", "database", "Save the booking", "Store the booking and guest details.", {
        outputs: ["Booking reference"],
      }),
      node("send_confirmation", "external_service", "Send confirmation", "Email and message the guest their booking reference."),
      node("booked", "end", "Booking confirmed", "The guest has a confirmed booking."),
      node("answered", "end", "Question answered", "The guest got an answer."),
      node("declined", "end", "Not booked", "The guest didn't confirm or staff declined."),
    ],
    edges: [
      { id: "e1", source: "guest_message", target: "understand_request", label: "" },
      { id: "e2", source: "understand_request", target: "is_booking", label: "" },
      { id: "e3", source: "is_booking", target: "collect_details", label: "Booking" },
      { id: "e4", source: "is_booking", target: "answer_question", label: "Question" },
      { id: "e5", source: "answer_question", target: "answered", label: "" },
      { id: "e6", source: "collect_details", target: "check_availability", label: "" },
      { id: "e7", source: "check_availability", target: "rooms_available", label: "" },
      { id: "e8", source: "rooms_available", target: "confirm_quote", label: "Yes" },
      { id: "e9", source: "rooms_available", target: "offer_alternatives", label: "No" },
      { id: "e10", source: "offer_alternatives", target: "collect_details", label: "Guest picks another option" },
      { id: "e11", source: "confirm_quote", target: "staff_approval", label: "Confirmed" },
      { id: "e12", source: "confirm_quote", target: "declined", label: "Not confirmed" },
      { id: "e13", source: "staff_approval", target: "save_booking", label: "Approved" },
      { id: "e14", source: "staff_approval", target: "declined", label: "Declined" },
      { id: "e15", source: "save_booking", target: "send_confirmation", label: "" },
      { id: "e16", source: "send_confirmation", target: "booked", label: "" },
    ],
  },
  requirements: [
    { id: "r1", text: "Guests message on WhatsApp and the website chat.", status: "confirmed" },
    { id: "r2", text: "Bookings need dates, number of guests, room type and full name.", status: "confirmed" },
    { id: "r3", text: "Availability comes from the existing booking system's API.", status: "assumed" },
    { id: "r4", text: "Group bookings (4+ rooms) need front desk approval.", status: "confirmed" },
    { id: "r5", text: "Which booking system the hotel uses, and API access to it.", status: "missing" },
    { id: "r6", text: "Whether a deposit is taken at booking time.", status: "unresolved" },
  ],
};
