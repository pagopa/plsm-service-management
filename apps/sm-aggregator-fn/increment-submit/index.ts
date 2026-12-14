import { app } from "@azure/functions";
import { handler } from "./handler";

app.http("increment-submit", {
  methods: ["POST"],
  authLevel: "function",
  route: "increment/submit",
  handler: (request, context) => handler(request, context),
});
