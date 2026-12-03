import { app } from "@azure/functions";
import { handler } from "./handler";

app.http("increment-parse", {
  methods: ["POST"],
  authLevel: "function",
  route: "increment/parse",
  handler,
});
