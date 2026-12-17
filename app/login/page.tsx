import { signIn, sendReset } from "@/lib/actions/auth";
import { Notice } from "@/components/ui";
export const metadata = { title: "Log in" };
export default function Login({ searchParams }: { searchParams: any }) {
  const sp = searchParams.error === "suspended" ? { err: "This account has been suspended. Contact support." } : searchParams;
  return (
    <div className="section"><div className="wrap" style={{ maxWidth: 440 }}>
      <h1>Log in</h1><Notice sp={sp} />
      <form action={signIn}>
        <input type="hidden" name="next" value={searchParams.next || ""} />
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
        <button className="btn block">Log in</button>
      </form>
      <details style={{ marginTop: 16 }}><summary className="small">Forgot your password?</summary>
        <form action={sendReset} className="inline-form" style={{ marginTop: 10 }}><input name="email" type="email" placeholder="Your email" required aria-label="Email" /><button className="btn ghost sm">Send link</button></form></details>
      <p className="small">New to TekSkool? <a href={`/register${searchParams.next ? `?next=${encodeURIComponent(searchParams.next)}` : ""}`}>Create an account</a></p>
    </div></div>
  );
}
