export const metadata = { title: "About TekSkool" };
export default function About() {
  return (
    <div className="section"><div className="wrap narrow stack">
      <h1>About TekSkool</h1>
      <p>TekSkool is a digital learning marketplace that connects learners with knowledgeable instructors and practical skills. We start with Data Analytics and Artificial Intelligence, and welcome instructors teaching other useful skills.</p>
      <p>Every course is pre-recorded, so you learn when it suits you. Every course is reviewed before it is published, and every instructor is approved before they can teach on the platform.</p>
      <p>TekSkool is owned and operated by 001TechIQ, and also publishes its own courses alongside those of independent instructors.</p>
      <div className="row"><a className="btn" href="/courses">Browse courses</a><a className="btn ghost" href="/become-instructor">Become an instructor</a></div>
    </div></div>
  );
}
