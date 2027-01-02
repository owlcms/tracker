<script>
  import '../app.css';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { textDirection } from '$lib/home-texts.js';
  import { languageIn } from '$lib/url-language.js';

  // the direction of the language of the page, which the boards of OWLCMS get from it
  $: language = languageIn($page.url.searchParams) || $page.data.language || $page.data.options?.language;
  $: if (browser) document.documentElement.dir = textDirection(language);
</script>

<slot />
