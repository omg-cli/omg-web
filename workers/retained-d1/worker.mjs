const retentionMs = 90 * 24 * 60 * 60 * 1000;

export default {
  async scheduled(controller, env) {
    const cutoff = controller.scheduledTime - retentionMs;
    const result = await env.RETAINED_DB.prepare(
      `DELETE FROM site_analytics_events
       WHERE created_at < ?
         AND event_type IN ('pageview', 'click', 'performance')
         AND (json_extract(properties, '$.path') = '/docs'
              OR substr(json_extract(properties, '$.path'), 1, 6) = '/docs/')`
    )
      .bind(cutoff)
      .run();
    console.log({ event: 'retained_d1.docs_cleanup', cutoff, deleted: result.meta.changes });
  },
};
