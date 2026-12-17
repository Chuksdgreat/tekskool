import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Notice } from "@/components/ui";
import Uploader from "@/components/Uploader";
import { saveInstructorProfile, savePayout } from "@/lib/actions/instructor";
export default async function Settings({ searchParams }: { searchParams: any }) {
  const { user, profile } = await requireRole("instructor", "/instructor/settings");
  const sb = createClient();
  const [{ data: ip }, { data: pay }] = await Promise.all([
    sb.from("instructor_profiles").select("*").eq("user_id", user.id).single(),
    sb.from("instructor_payout_details").select("*").eq("user_id", user.id).maybeSingle(),
  ]);
  return (<div className="narrow stack"><h1>Profile and payout</h1><Notice sp={searchParams} />
    <form action={saveInstructorProfile} className="panel"><h2>Public instructor profile</h2>
      <div className="field"><label htmlFor="full_name">Display name</label><input id="full_name" name="full_name" defaultValue={profile.full_name} required /></div>
      <Uploader bucket="avatars" name="avatar_url" accept="image/*" label="Profile picture" />
      <div className="field"><label htmlFor="headline">Headline</label><input id="headline" name="headline" defaultValue={ip?.headline} /></div>
      <div className="field"><label htmlFor="bio">Biography</label><textarea id="bio" name="bio" defaultValue={ip?.bio} /></div>
      <div className="field"><label htmlFor="expertise">Expertise (comma separated)</label><input id="expertise" name="expertise" defaultValue={(ip?.expertise || []).join(", ")} /></div>
      <div className="field"><label htmlFor="website">Website</label><input id="website" name="website" type="url" defaultValue={ip?.website || ""} /></div>
      <button className="btn">Save profile</button></form>
    <form action={savePayout} className="panel"><h2>Payout details</h2><p className="small muted">Private. Only you and TekSkool administrators can see this.</p>
      <div className="field"><label htmlFor="bank_name">Bank name</label><input id="bank_name" name="bank_name" defaultValue={pay?.bank_name} required /></div>
      <div className="field"><label htmlFor="account_name">Account name</label><input id="account_name" name="account_name" defaultValue={pay?.account_name} required /></div>
      <div className="field"><label htmlFor="account_number">Account number</label><input id="account_number" name="account_number" inputMode="numeric" pattern="[0-9]{10}" defaultValue={pay?.account_number} required /><div className="hint">10-digit NUBAN account number.</div></div>
      <button className="btn">Save payout details</button></form></div>);
}
