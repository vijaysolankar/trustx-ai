# TrustX AI — Cloud Run Cost Guardrails & Free-Tier Guide

This deployment is configured to stay inside the Google Cloud / Firebase free tiers for demo traffic while preventing runaway bills.

---

## 1. Configured Guardrails (`cloudrun/service.yaml`)

| Setting | Value | Why |
| :--- | :--- | :--- |
| Region | `asia-south1` | Co-located near primary users; standard Tier 1 pricing |
| Billing Mode | Request-based (`cpu-throttling: true`) | CPU bills only while handling requests (zero idle CPU cost) |
| Min Instances | `0` | Scales to zero when idle (`$0/month` idle compute) |
| Max Instances | `3` | Hard ceiling preventing autoscaling bill spikes |
| Resources | `1 vCPU`, `2 GiB RAM`, `concurrency: 8` | Fits OpenCV / OCR / PDF workloads comfortably |
| Timeout | `300s` | Bounds maximum single-request compute duration |

### Cold-Start vs Warm-Instance Trade-Off
- With `minScale: 0` (default), the first request after idle incurs a cold start (~1.6s Python import + container boot) at **$0 idle cost**.
- If zero cold start is required for a live demo window, temporarily set `--min-instances=1` (estimated ~$15–$25/month for 1 vCPU + 2 GiB under request-based billing with idle throttling, or ~$45+/month with always-on CPU), then revert to `--min-instances=0` afterward.

---

## 2. Monthly Free-Tier Allowances (Demo Traffic Reference)

- **Cloud Run:** 2,000,000 requests, 360,000 vCPU-seconds, 180,000 GiB-seconds, and 1 GB North America egress per month (note: `asia-south1` carries small regional network egress rates beyond free allowances).
- **Cloud Firestore:** 50,000 document reads, 20,000 writes, 20,000 deletes, and 1 GiB storage per day/project.
- **Secret Manager:** 6 active secret versions and 10,000 access operations/month free (`trustx-secret-key`, `trustx-hash-salt`, `trustx-gemini-api-key` = 3 active versions).
- **Artifact Registry:** 0.5 GB storage/month free — periodically prune old image tags so container storage stays within ~0.5–1.5 GB.

---

## 3. Setting a Billing Budget Alert (Required Before Launch)

1. Open **Google Cloud Console -> Billing -> Budgets & alerts**.
2. Click **Create budget**, scope it to your `trustx-ai` project, and set a monthly amount (e.g., **$5.00** or **₹400**).
3. Configure threshold alerts at **50%**, **90%**, and **100%** (actual and forecasted) with email notifications to the project owner.
4. Optionally link a Cloud Pub/Sub budget notification to disable billing or cap traffic if an alert fires.

---

## 4. Turning the Service Off / Cleanup

To stop all Cloud Run traffic immediately without deleting data:

```bash
# Option A: Restrict ingress to internal only (blocks public traffic)
gcloud run services update trustx-ai-api --region=asia-south1 --ingress=internal

# Option B: Delete the Cloud Run service completely (Firestore data remains intact)
gcloud run services delete trustx-ai-api --region=asia-south1 --quiet
```

To also remove container images from Artifact Registry:
```bash
gcloud artifacts repositories delete trustx-ai --location=asia-south1 --quiet
```
