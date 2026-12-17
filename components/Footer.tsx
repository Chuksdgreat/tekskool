import Logo from "./Logo";
import { subscribeNewsletter } from "@/lib/actions/public";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-grid">
          <div><Logo /><p className="small" style={{ marginTop: 12 }}>Learn. Teach. Earn.<br />A learning marketplace connecting learners with knowledgeable instructors and practical skills.</p></div>
          <div><h4>Learn</h4><ul><li><a href="/courses">All courses</a></li><li><a href="/categories">Categories</a></li><li><a href="/instructors">Instructors</a></li><li><a href="/verify-certificate">Verify a certificate</a></li></ul></div>
          <div><h4>TekSkool</h4><ul><li><a href="/about">About</a></li><li><a href="/become-instructor">Become an instructor</a></li><li><a href="/faq">FAQ</a></li><li><a href="/contact">Contact</a></li></ul></div>
          <div>
            <h4>Get new course updates</h4>
            <form action={subscribeNewsletter} className="inline-form">
              <input name="email" type="email" required placeholder="you@example.com" aria-label="Email address" style={{ maxWidth: 220 }} />
              <button className="btn sm">Subscribe</button>
            </form>
          </div>
        </div>
        <p className="small" style={{ marginTop: 32 }}>&copy; {new Date().getFullYear()} TekSkool, owned and operated by 001TechIQ.</p>
      </div>
    </footer>
  );
}
