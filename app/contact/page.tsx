import { sendContact } from "@/lib/actions/public";
import { Notice } from "@/components/ui";
export const metadata = { title: "Contact us" };
export default function Contact({ searchParams }: { searchParams: any }) {
  return (
    <div className="section"><div className="wrap narrow"><h1>Contact us</h1><Notice sp={searchParams} />
      <form action={sendContact}>
        <div className="grid2"><div className="field"><label htmlFor="name">Name</label><input id="name" name="name" required /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div></div>
        <div className="field"><label htmlFor="subject">Subject</label><input id="subject" name="subject" /></div>
        <div className="field"><label htmlFor="message">Message</label><textarea id="message" name="message" required /></div>
        <button className="btn">Send message</button>
      </form></div></div>
  );
}
