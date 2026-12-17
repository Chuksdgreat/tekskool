import { requireUser } from "@/lib/auth";
import { updateProfile } from "@/lib/actions/student";
import { Notice } from "@/components/ui";
import Uploader from "@/components/Uploader";
export default async function Settings({ searchParams }: { searchParams: any }) {
  const { profile } = await requireUser();
  return (<div className="narrow"><h1>Profile settings</h1><Notice sp={searchParams} />
    <form action={updateProfile} className="panel">
      <div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" defaultValue={profile.full_name} required /><div className="hint">This name appears on your certificates.</div></div>
      <div className="field"><label>Email</label><input value={profile.email || ""} disabled /></div>
      <Uploader bucket="avatars" name="avatar_url" accept="image/*" label="Profile picture" />
      <button className="btn">Save changes</button>
    </form></div>);
}
