import { getRequestConfig } from "next-intl/server";
import enMessages from "../messages/en.json";

export default getRequestConfig(async () => ({
  // Static export has no middleware request negotiation; unprefixed pages use English.
  locale: "en-US",
  messages: enMessages,
}));
