# AWS Agent Toolkit Proof & Amplify Hosting Deployment Guide

Target Hackathon: **AWS Amplify Your Ideas Hackathon**
Deadline: **2027-01-15 23:59 PST** (`2027-01-16 16:59 KST`)
Mandatory Category Tag: `#workplace-efficiency`

> This guide stays strictly local until you choose to run the deployment and submission commands yourself.

---

## Step 1: Install & Verify the AWS Agent Toolkit Amplify Skill (Terminal Proof Screenshot)

Run the official skill installation and configuration commands in your terminal, then capture a clean screenshot showing successful installation/verification for your Builder Center submission:

```bash
# 1. Install the official AWS Amplify skill from Agent Toolkit for AWS
npx skills add aws/agent-toolkit-for-aws --skill aws-amplify

# 2. Verify AWS CLI / Agent Toolkit configuration
aws configure agent-toolkit
```

*(If `aws configure agent-toolkit` is not yet in your local AWS CLI version, verify `aws --version` and capture the `npx skills add aws/agent-toolkit-for-aws --skill aws-amplify` success output along with `ls ~/.claude/skills` or the installed skill path.)*

---

## Step 2: Run Local Verification Before Pushing

```bash
cd d:\UserData\Desktop\earn\hackathons\aws-amplify-roofline
npm install
npm test
npm run build
```

Verify:
- All Vitest unit tests pass (`rooflineEngine.test.ts`, `forensicsParser.test.ts`, `tcoEngine.test.ts`).
- `tsc --noEmit && vite build` exits `0` and produces `dist/`.

---

## Step 3: Deploy on AWS Amplify Basic Plan ($0/month)

1. Push `aws-amplify-roofline` to a public GitHub repository (your explicit action).
2. Open the **AWS Amplify Console** -> **Create new app** -> **Deploy from GitHub**.
3. Select the repository and branch (`main`). Amplify automatically detects `amplify.yml` and the `amplify/` Gen 2 backend (`amplify/backend.ts`, `auth/resource.ts`, `data/resource.ts`).
4. Confirm you are on the **AWS Amplify Basic Plan ($0/mo)** tier and click **Save and deploy**.
5. Wait for both **Backend (Gen 2)** and **Frontend (Vite)** phases to succeed and note your live `https://main.<app-id>.amplifyapp.com` URL.
6. Open the live URL and verify:
   - Top status chip shows `AMPLIFY SYNC` (after `amplify_outputs.json` is published by `ampx pipeline-deploy`) or `LOCAL SANDBOX` if frontend-only hosting was selected.
   - All 3 modules (`01 Cluster Bench`, `02 Hardware Gate`, `03 36M TCO`) work with zero browser console errors.
   - `Cmd+K` / `Ctrl+K` Command Palette and Light/Dark toggle work cleanly.

---

## Step 4: Publish on AWS Builder Center (`builder.aws.com`)

1. Sign in to [builder.aws.com](https://builder.aws.com).
2. Create a new article and paste [docs/BUILDER_CENTER_ARTICLE.md](BUILDER_CENTER_ARTICLE.md).
3. Add **exactly one** mandatory category tag: `#workplace-efficiency`.
4. Attach:
   - Live deployed Amplify URL (`https://main.<app-id>.amplifyapp.com`)
   - Public GitHub repository URL
   - Terminal proof screenshot from Step 1
   - Demo video link (recorded using [docs/DEMO_VIDEO_SCRIPT.md](DEMO_VIDEO_SCRIPT.md), `<2:45`)
5. Double-check all 6 mandatory article elements are present before clicking Publish (well ahead of `2027-01-15 23:59 PST`).
