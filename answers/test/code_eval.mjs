// Fresh tasks written for this check. Each has a Python assert that is run after generation.
import { URL } from "node:url";
import { spawnSync } from "node:child_process";
import handler from "../api/index.js";
const tasks = [
  ["Write a function to compute the nth Fibonacci number iteratively. Python 3.11 interface: def fib(n). Example: assert fib(10)==55", "assert fib(10)==55 and fib(0)==0 and fib(1)==1 and fib(20)==6765"],
  ["Write a python function to check whether a string is a palindrome ignoring case and non-alphanumeric characters. Python 3.11 interface: def is_pal(s). Example: assert is_pal('A man, a plan, a canal: Panama')==True", "assert is_pal('A man, a plan, a canal: Panama')==True and is_pal('race a car')==False and is_pal('')==True"],
  ["Write a function to find the maximum sum of a contiguous subarray. Python 3.11 interface: def max_sub(a). Example: assert max_sub([-2,1,-3,4,-1,2,1,-5,4])==6", "assert max_sub([-2,1,-3,4,-1,2,1,-5,4])==6 and max_sub([-3,-1,-2])==-1 and max_sub([5])==5"],
  ["Write a function to merge two sorted lists into one sorted list. Python 3.11 interface: def merge(a,b). Example: assert merge([1,3,5],[2,4,6])==[1,2,3,4,5,6]", "assert merge([1,3,5],[2,4,6])==[1,2,3,4,5,6] and merge([],[1])==[1] and merge([1,1],[1])==[1,1,1]"],
  ["Write a function that returns the number of days in a month given the year and month, handling leap years. Python 3.11 interface: def dim(y,m). Example: assert dim(2024,2)==29", "assert dim(2024,2)==29 and dim(2023,2)==28 and dim(1900,2)==28 and dim(2000,2)==29 and dim(2023,12)==31 and dim(2023,4)==30"],
  ["Write a function to convert a Roman numeral to an integer. Python 3.11 interface: def roman(s). Example: assert roman('MCMXCIV')==1994", "assert roman('MCMXCIV')==1994 and roman('III')==3 and roman('LVIII')==58 and roman('IX')==9"],
];
let pass = 0;
for (const [q, test] of tasks) {
  const u = new URL("https://x.test/code"); u.searchParams.set("question", q);
  const res = { setHeader() {}, end(b) { this.body = b; } };
  const t = Date.now();
  await handler({ url: u.pathname + u.search, headers: { "x-forwarded-for": "10.0.0.1" } }, res);
  const j = JSON.parse(res.body);
  const code = j.code || "";
  const r = spawnSync("python3", ["-c", code + "\n" + test], { encoding: "utf8", timeout: 10000 });
  const okk = r.status === 0; if (okk) pass++;
  console.log(okk ? "PASS" : "FAIL", `${Date.now() - t}ms`, q.slice(0, 60), okk ? "" : (j.answer || "").slice(0, 200) + " " + r.stderr.slice(-200));
}
console.log(`${pass}/${tasks.length} passed`);
