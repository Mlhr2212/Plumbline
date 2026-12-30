import { seeOther, sessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const res = seeOther("/settings");
  res.headers.append("Set-Cookie", sessionCookie(req, "", 0));
  return res;
}
