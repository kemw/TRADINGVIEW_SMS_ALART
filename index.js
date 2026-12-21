// Load environment variables from the .env file
require("dotenv").config();

const express = require("express");
const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");

// --- Configuration ---
const PORT = process.env.PORT || 3000;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const AFROMESSAGE_BASE_URL = process.env.AFROMESSAGE_BASE_URL;
const AFROMESSAGE_TOKEN = process.env.AFROMESSAGE_TOKEN;
const AFROMESSAGE_ID = process.env.AFROMESSAGE_ID;
const SMS_RECIPIENT = process.env.SMS_RECIPIENT; // replace with your phone number
const SMS_SENDER = process.env.SMS_SENDER; // Your registered sender name

// Basic validation for environment variables
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
  console.error(
    "❌ Missing required environment variables. Please check your .env file."
  );
  //  process.exit(1);
}

// --- Initialize Express & Telegram Bot ---
const app = express();
// Use Express's built-in JSON parser to handle webhook data
app.use(express.json());
app.get("/ping", (req, res) => {
    res.status(200).send("OK");
});

// Initialize the Telegram Bot.
// We set polling to false because we are using webhooks to trigger actions, not listening for incoming Telegram messages.
const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: false });
console.log("✅ Telegram Bot initialized.");

// === Send SMS via Afromessage ===
async function sendSMS(to, message) {
  try {
    const url = new URL(AFROMESSAGE_BASE_URL);
    //  url.searchParams.append("from",AFROMESSAGE_ID);
    url.searchParams.append("to", to);
    url.searchParams.append(
      "message",
      `Symbol : ${message.symbol} \n Price : ${message.price} `
    );
    // url.searchParams.append("sender",`${SMS_SENDER} : ${message.symbol} `);

    const response = await axios.get(url.toString(), {
      headers: { Authorization: `Bearer ${AFROMESSAGE_TOKEN}` },
    });

    console.log("SMS response:", response.data);
    return response.data;
  } catch (err) {
    console.error("SMS error:", err.response?.data || err.message);
  }
}

// --- Webhook Endpoint ---
// This is the URL that ProxiedMail will send POST requests to.
app.post("/webhook/tradingview", async (req, res) => {
  try {
    console.log("--- Webhook Received ---");

    // The email content from ProxiedMail is typically in the 'text' property of the request body.
    const emailBody = req.body.payload;

    if (!emailBody || !emailBody.Subject?.includes("Alert")) {
      console.error('❌ No "Alert" property found in the webhook payload.');
      // Respond to ProxiedMail that there was an issue.
      return res.status(400).send("Bad Request: Missing email body.");
    }

    // We often just need the payload object body plain, which is usually the TradingView alert message.
    const alertMessage = emailBody["body-plain"];

    const symbolMatch = alertMessage.match(/Symbol\s*:\s*([A-Z0-9]+)/i);
    const priceMatch = alertMessage.match(/Price\s*:\s*([\d.]+)/i);

    const symbol = symbolMatch ? symbolMatch[1] : "Unknown";
    const price = priceMatch ? priceMatch[1] : "Unknown";

    // Clean Telegram message
    const message = `✅📈 *TradingView Alert*\nSymbol: ${symbol}\nPrice: ${price}`;
    console.log(message);
    // Send Sms
    await sendSMS(SMS_RECIPIENT, { symbol, price });

    res.status(200).send("OK");

  } catch (err) {
    console.error("Webhook error:", err.message);
    res.sendStatus(500);
  }

  // console.log("object of hook "+ emailBody+ JSON.stringify(emailBody));
  // Format the message for Telegram using MarkdownV2.
  // Note: Certain characters like '.', '-', '!', etc., must be escaped with a backslash.
  /*   const formattedMessage = `
 🚨 *TradingView Alert* 🚨

 \`\`\`
 ${req.body.payload.replace(/([_*\[\]()~`>#+\-=|{}.!])/g, "\\$1")}
 \`\`\`

 *Timestamp*: \`${new Date().toISOString().replace("T", " ").substring(0, 19)}\`
      `;

  // Send the formatted message to your Telegram chat.
  bot
    .sendMessage(TELEGRAM_CHAT_ID, formattedMessage, {
      parse_mode: "MarkdownV2",
    })
    .then(() => {
      console.log("✅ Notification sent to Telegram successfully!");
      // Respond to ProxiedMail that we processed the webhook successfully.
      res.status(200).send("Webhook processed successfully.");
    })
    .catch((error) => {
    //  console.error("❌ Failed to send Telegram notification:", error.message);
      // Respond to ProxiedMail that there was an internal server error.
      res.status(500).send("Internal Server Error.");
    }); */
});

// A simple root endpoint to check if the server is running.
app.get("/", (req, res) => {
  res.send("TradingView Alerter is running!");
});

// --- Start the Server ---
app.listen(PORT, () => {
  console.log(`🚀 Server is running and listening on http://localhost:${PORT}`);
  console.log(`Webhook endpoint is ready at /webhook/tradingview`);
});

/* usage

   Symbol : {{ticker}}
    Price : {{close}}
 */
