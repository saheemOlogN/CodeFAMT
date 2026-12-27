const Redis = require("ioredis")

const createRedisConnection = ({ maxRetriesPerRequest = 1 } = {}) => {
    const url = process.env.REDIS_URL

    if (!url) {
        throw new Error("REDIS_URL is missing from .env")
    }

    if (!/^rediss?:\/\//.test(url)) {
        throw new Error("REDIS_URL must start with redis:// or rediss://")
    }

    const redis = new Redis(url, {
        lazyConnect: true,
        maxRetriesPerRequest
    })

    redis.on("error", (error) => {
        console.error("Redis connection error", error.code || error.name)
    })

    return redis
}

module.exports = createRedisConnection
