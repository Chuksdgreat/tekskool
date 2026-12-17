import { signUp } from "@/lib/actions/auth";
import { Notice } from "@/components/ui";
export const metadata = { title: "Create your account" };
export default function Register({ searchParams }: { searchParams: any }) {
  return (
    <div className="section"><div className="wrap" style={{ maxWidth: 440 }}>
      <h1>Create your account</h1><Notice sp={searchParams} />
      <form action={signUp}>
        <input type="hidden" name="next" value={searchParams.next || ""} />
        <div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" autoComplete="name" required /></div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /><div className="hint">At least 8 characters.</div></div>
        <button className="btn block">Create account</button>
      </form>
      <p className="small">Already registered? <a href="/login">Log in</a></p>
    </div></div>
  );
}
