// Vercel entry for functions/why.mjs ("Why go", stage C1, decision 009). Off unless WHY_ENABLED=1 and ANTHROPIC_API_KEY are
// set. Also reads KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN (day counters), WHY_SALT, WHY_EFFORT,
// WHY_PER_DEVICE_DAY, WHY_CALLS_PER_DAY.
import why from '../functions/why.mjs';

export default { fetch: request => why(request, process.env) };
