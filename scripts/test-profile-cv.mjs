import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

const base = process.env.CV_TEST_BASE_URL;
const connectionString = process.env.CV_TEST_DATABASE_URL;
if (!base || !connectionString) throw new Error("Set CV_TEST_BASE_URL and CV_TEST_DATABASE_URL for an isolated, migrated test instance.");

const pool = new Pool({ connectionString });
const actorIds = [];
const limit = 5 * 1024 * 1024;
const now = new Date();

function pdf(label) {
  const stream = "% " + label + "\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <<>> /Contents 4 0 R >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let file = "%PDF-1.7\n";
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(file.length);
    file += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  }
  const xref = file.length;
  file += "xref\n0 5\n0000000000 65535 f \n";
  for (const offset of offsets) file += String(offset).padStart(10, "0") + " 00000 n \n";
  return Buffer.from(file + "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
}

async function account(role) {
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  await pool.query(
    'INSERT INTO "User" (id,name,phone,"passwordHash",role,"emailVerified","phoneVerified","updatedAt") VALUES ($1,$2,$3,$4,$5,true,true,$6)',
    [id, "CV test account", id, "unused-test-password-hash", role, now],
  );
  actorIds.push(id);
  await pool.query('INSERT INTO "Session" (id,"userId","tokenHash","expiresAt") VALUES ($1,$2,$3,$4)', [
    randomUUID(), id, createHash("sha256").update(token).digest("hex"), new Date(Date.now() + 3600000),
  ]);
  return { id, cookie: "vexa_session=" + token };
}

async function employer(account) {
  const id = randomUUID();
  await pool.query(
    'INSERT INTO "EmployerProfile" (id,"userId","businessName","businessType",industry,governorate,city,"verificationStatus","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [id, account.id, "CV test company", "Company", "Technology", "Cairo", "Cairo", "VERIFIED", now],
  );
  return id;
}

async function job(employerId) {
  const { rows: [row] } = await pool.query(
    'INSERT INTO "EmployerJob" (id,"employerId",title,category,governorate,city,"workType",description,requirements,status,"publishedAt","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11) RETURNING "publicId"',
    [randomUUID(), employerId, "CV test job", "Technology", "Cairo", "Cairo", "Full time", "CV test description", "CV test requirements", "PUBLISHED", now],
  );
  return -row.publicId;
}

async function request(path, user, expected, options = {}) {
  const headers = { origin: base, ...options.headers };
  if (user) headers.cookie = user.cookie;
  const response = await fetch(base + path, { redirect: "manual", ...options, headers });
  if (response.status !== expected) {
    assert.fail((options.method || "GET") + " " + path + " expected " + expected + "; received " + response.status + " " + await response.text());
  }
  return response;
}

const profile = "/api/profile/cv";
const applications = "/api/applications";
const submitted = (user, jobId) => applications + "/cv?userId=" + user.id + "&jobId=" + jobId;

function upload(user, body, name = "cv.pdf", type = "application/pdf", method = "PUT") {
  return { method, body, headers: { "content-type": type, "x-cv-filename": encodeURIComponent(name), "x-actor-id": user.id } };
}

function apply(user, jobId, cvVersion) {
  return {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: user.id, jobId, action: "apply", cvVersion }),
  };
}

async function verifyPdf(response, disposition, bytes) {
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.match(response.headers.get("content-disposition"), new RegExp("^" + disposition));
  assert.match(response.headers.get("cache-control"), /private.*no-store/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
}

async function run() {
  const owner = await account("JOB_SEEKER");
  const stranger = await account("JOB_SEEKER");
  const recipient = await account("EMPLOYER");
  const otherEmployer = await account("EMPLOYER");
  const admin = await account("ADMIN");
  const recipientId = await employer(recipient);
  const otherEmployerId = await employer(otherEmployer);
  const savedJob = await job(recipientId);
  const optionalJob = await job(recipientId);
  const uploadJob = await job(otherEmployerId);
  const original = pdf("original");
  const replacement = pdf("replacement");
  const attachment = pdf("application upload");

  await request(profile, null, 401);
  await request(profile, recipient, 403);
  assert.equal((await (await request(profile, owner, 200)).json()).cv, null);
  await request(profile, owner, 403, upload(stranger, original));
  await request(profile, owner, 403, { ...upload(owner, original), headers: { ...upload(owner, original).headers, "sec-fetch-site": "cross-site" } });
  await request(profile, owner, 415, upload(owner, original, "cv.pdf", "text/plain"));
  await request(profile, owner, 400, upload(owner, original, "cv.txt"));
  await request(profile, owner, 415, upload(owner, Buffer.from("%PDF-1.7\nfake content")));
  await request(profile, owner, 413, upload(owner, Buffer.alloc(limit + 1)));
  const exactLimit = Buffer.concat([original, Buffer.alloc(limit - original.length, 32)]);
  // Put padding before the final trailer so EOF remains within the end of the file.
  const eofOffset = original.indexOf("startxref");
  original.subarray(eofOffset).copy(exactLimit, limit - (original.length - eofOffset));
  exactLimit.fill(32, eofOffset, limit - (original.length - eofOffset));
  await request(profile, owner, 200, upload(owner, exactLimit));
  const saved = (await (await request(profile, owner, 200, upload(owner, original, "سيرة ذاتية.pdf"))).json()).cv;
  assert.equal(saved.size, original.length);
  assert.equal(saved.name, "سيرة ذاتية.pdf");
  await verifyPdf(await request(profile + "?format=preview", owner, 200), "inline", original);
  await verifyPdf(await request(profile + "?format=download", owner, 200), "attachment", original);
  await request(profile + "?format=download&userId=" + owner.id, stranger, 404);
  await request(profile + "?format=download", recipient, 403);

  await request(applications, owner, 200, apply(owner, savedJob, saved.version));
  await request(applications, owner, 200, apply(owner, optionalJob));
  await request(applications + "?jobId=" + uploadJob, owner, 415, upload(owner, Buffer.from("fake"), "cv.pdf", "application/pdf", "POST"));
  await request(applications + "?jobId=" + uploadJob, owner, 200, upload(owner, attachment, "new.pdf", "application/pdf", "POST"));
  assert.equal((await (await request(profile, owner, 200)).json()).cv.version, saved.version);
  const recipientRows = (await (await request("/api/company/applications", recipient, 200)).json()).applications;
  assert.equal(recipientRows.find(item => item.jobId === savedJob).cv.name, saved.name);
  assert.equal(recipientRows.find(item => item.jobId === optionalJob).cv, null);

  const download = submitted(owner, savedJob);
  await request(download, null, 401);
  await request(download, stranger, 404);
  await request(download, otherEmployer, 404);
  await request(download, admin, 404);
  await request(submitted(owner, optionalJob), recipient, 404);
  await verifyPdf(await request(download, owner, 200), "attachment", original);
  await verifyPdf(await request(download, recipient, 200), "attachment", original);
  await verifyPdf(await request(submitted(owner, uploadJob), otherEmployer, 200), "attachment", attachment);
  await request(submitted(owner, uploadJob), recipient, 404);

  await pool.query('UPDATE "EmployerProfile" SET "verificationStatus"=$1 WHERE id=$2', ["REJECTED", recipientId]);
  await request(download, recipient, 404);
  await pool.query('UPDATE "EmployerProfile" SET "verificationStatus"=$1 WHERE id=$2', ["VERIFIED", recipientId]);
  await pool.query('UPDATE "User" SET "phoneVerified"=false WHERE id=$1', [recipient.id]);
  await request(download, recipient, 404);
  await pool.query('UPDATE "User" SET "phoneVerified"=true WHERE id=$1', [recipient.id]);

  const { rows: [sealed] } = await pool.query('SELECT document FROM "ApplicationCv" WHERE "userId"=$1 AND "jobId"=$2', [owner.id, savedJob]);
  assert.notEqual(sealed.document.subarray(0, 5).toString("ascii"), "%PDF-");
  const current = (await (await request(profile, owner, 200, upload(owner, replacement))).json()).cv;
  assert.notEqual(current.version, saved.version);
  await verifyPdf(await request(profile + "?format=download", owner, 200), "attachment", replacement);
  const staleJob = await job(recipientId);
  assert.equal((await (await request(applications, owner, 409, apply(owner, staleJob, saved.version))).json()).message, "CV_CHANGED");
  await request(applications, owner, 200, apply(owner, savedJob, current.version));
  await request(profile, owner, 204, { method: "DELETE", headers: { "x-actor-id": owner.id } });
  await request(profile + "?format=download", owner, 404);
  await verifyPdf(await request(download, recipient, 200), "attachment", original);
  await verifyPdf(await request(download, owner, 200), "attachment", original);
  console.log("CV HTTP integration passed: PDF and size validation, preview/download, optional and fresh uploads, encrypted storage, employer/owner authorization, stale selections, replacement and removal.");
}

(async () => {
  try { await run(); }
  finally {
    try { if (actorIds.length) await pool.query('DELETE FROM "User" WHERE id = ANY($1::text[])', [actorIds]); }
    finally { await pool.end(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
