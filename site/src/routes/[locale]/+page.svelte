<script lang="ts">
  import HomePageView from '../../lib/components/home/HomePageView.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<HomePageView
  path={data.seo.meta.path}
  ogLocale={data.seo.meta.ogLocale}
  title={data.seo.title}
  description={data.seo.description}
/>
