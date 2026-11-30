import {azureStorage} from "./azure-storage.mjs";
import {prometheusPublic} from "./prometheus-public.mjs";
import {azureMetering} from "./azure-metering.mjs";
import {githubHealth} from "./github-health.mjs";
import {kubernetesUsage} from "./kubernetes.mjs";
// v8: preserve the downloaded engines and broaden public-quota question grammar.
import {cloudUsage as version5} from "./cloud-v5.mjs";
import {githubNative, correctPublicGraphql} from "./github-native.mjs";
import {publicQuota} from "./public-quota.mjs";
import {quotaLanguage} from "./quota-language.mjs";
async function legacy(q, fetcher = fetch) {
  return githubNative(q) || await quotaLanguage(q, fetcher) || await publicQuota(q, fetcher) || correctPublicGraphql(await version5(q, fetcher));
}

async function previous(q, fetcher = fetch) {
  return await kubernetesUsage(q, params => legacy(params, fetcher)) || await legacy(q, fetcher);
}

export async function cloudUsage(q, fetcher = fetch) {
  return await prometheusPublic(q, fetcher) || azureStorage(q) || azureMetering(q) || await githubHealth(q, fetcher) || await previous(q, fetcher);
}
