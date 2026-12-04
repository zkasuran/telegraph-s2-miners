import { ibanCheck, abaCheck, cardCheck, networkOf } from "../lib/payment.mjs";
const t = (n, a, b) => console.log((JSON.stringify(a) === JSON.stringify(b) ? "ok  " : "FAIL") + " " + n, JSON.stringify(a));
// public test vectors
t("iban DE valid", ibanCheck("DE89 3704 0044 0532 0130 00").valid, true);
t("iban GB valid", ibanCheck("GB29NWBK60161331926819").valid, true);
t("iban FR valid", ibanCheck("FR1420041010050500013M02606").valid, true);
t("iban DE bad digit", ibanCheck("DE89370400440532013001").valid, false);
t("iban wrong length", ibanCheck("DE8937040044053201300").valid, false);
t("iban NL valid", ibanCheck("NL91ABNA0417164300").valid, true);
t("aba 021000021 valid", abaCheck("021000021").valid, true);
t("aba 011401533 valid", abaCheck("011401533").valid, true);
t("aba bad", abaCheck("021000022").valid, false);
t("visa test", cardCheck("4111111111111111").valid, true);
t("visa network", cardCheck("4111111111111111").network, "VISA");
t("amex test", cardCheck("378282246310005").network, "AMERICAN EXPRESS");
t("mc test", cardCheck("5555555555554444").network, "MASTERCARD");
t("discover test", cardCheck("6011111111111117").network, "DISCOVER");
t("luhn fail", cardCheck("4111111111111112").valid, false);
t("bin 653680 network", networkOf("653680")?.name, "DISCOVER");
