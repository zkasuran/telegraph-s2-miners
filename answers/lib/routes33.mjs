// Routes for the intent engine, one per Telegraph intent.
import { dnsRoute, email } from "./g/dnsmail.mjs";
import { weather, storm, air } from "./g/weather.mjs";

import { game, event } from "./g/sports.mjs";
import { threat, fraud, security, uptime } from "./g/sec.mjs";
import { chatRoute, summarize, extract, textAuth, taskQuality, product, shipment, plagiarism, caption } from "./g/text.mjs";
import { datacenter, vessel, papers, research_query, synthesis } from "./g/data.mjs";
import { regression } from "./g/regress.mjs";
import { loan, route, vendor, purchaseOrder, credit, fare } from "./g/money.mjs";

export const ROUTES33 = { dns: dnsRoute, email, weather, storm, air, game, event, loan, route, vendor, "purchase-order": purchaseOrder, credit, fare, threat, fraud, security, uptime, chat: chatRoute, summarize, extract, "text-authenticity": textAuth, "task-quality": taskQuality, product, shipment, plagiarism, caption, datacenter, vessel, papers, query: research_query, synthesis, regression };
