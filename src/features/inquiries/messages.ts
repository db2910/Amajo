// Visitor-facing submission messages, shared by the server flow and the client forms.
export const submissionMessages = {
  invalid: "Please check the highlighted fields.",
  context: "Please choose recognized journey context.",
  session: "This form has expired. Please reload the page and try again.",
  unavailable:
    "Sending is not available in this environment. Nothing has been submitted.",
  error:
    "We could not send your request just now. Your details are still here — please try again in a moment.",
  rateLimited:
    "We have received several requests from this connection. Please wait a few minutes before trying again.",
  conflict:
    "This form was already used for a different request. Please send it again.",
} as const;
