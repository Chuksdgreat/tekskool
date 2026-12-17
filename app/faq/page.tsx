export const metadata = { title: "FAQ" };
const QA: [string, string][] = [
  ["How do I access a course after buying it?", "Once your payment is verified, the course appears under My learning in your dashboard. Access is tied to your account."],
  ["What payment methods are supported?", "Paystack and Flutterwave, in naira. Available methods (card, bank transfer and others) depend on your provider account and bank."],
  ["I paid but cannot see my course.", "Payments are confirmed with our payment provider, which usually takes seconds. Refresh My learning. If it is still missing after a few minutes, contact us with your payment reference."],
  ["Do I get a certificate?", "Yes, for courses that offer one, once you complete the required share of lessons. Anyone can verify a certificate with its ID on the verification page."],
  ["Can I get a refund?", "Contact us with your order reference. Approved refunds remove access to the course."],
  ["Who can become an instructor?", "Any qualified person can apply. Our team reviews every application, and every course, before it goes live."],
  ["How do instructors get paid?", "Each sale is split automatically between the instructor and TekSkool according to the commission rate. Instructors request a withdrawal from their available balance, and an administrator processes it."],
];
export default function FAQ() {
  return (
    <div className="section"><div className="wrap narrow"><h1>Frequently asked questions</h1>
      {QA.map(([q, a]) => <details className="mod" key={q}><summary>{q}</summary><p style={{ padding: "0 16px 14px", margin: 0 }}>{a}</p></details>)}
    </div></div>
  );
}
