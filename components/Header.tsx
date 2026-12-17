import { getViewer } from "@/lib/auth";
import Logo from "./Logo";
import { signOut } from "@/lib/actions/auth";
import MobileMenu from "./MobileMenu";

export default async function Header() {
  const v = await getViewer();
  const role = v?.profile.role;
  const dash = role === "admin" ? "/admin" : role === "instructor" ? "/instructor" : "/dashboard";
  return (
    <MobileMenu logo={<Logo />}>
      <nav className="nav" aria-label="Main">
        <a href="/courses">Courses</a>
        <a href="/categories">Categories</a>
        <a href="/instructors">Instructors</a>
        <a href="/about">About</a>
        <a href="/faq">FAQ</a>
      </nav>
      <div className="hdr-right">
        {v ? (
          <>
            <a className="btn ghost sm" href="/dashboard">My learning</a>
            {role !== "student" && <a className="btn ghost sm" href={dash}>{role === "admin" ? "Admin" : "Teach"}</a>}
            <form action={signOut}><button className="btn sm dark">Log out</button></form>
          </>
        ) : (
          <>
            <a className="btn ghost sm" href="/become-instructor">Teach on TekSkool</a>
            <a className="btn ghost sm" href="/login">Log in</a>
            <a className="btn sm" href="/register">Sign up</a>
          </>
        )}
      </div>
    </MobileMenu>
  );
}
