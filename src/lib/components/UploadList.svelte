<!--
  The files that can be replaced by uploading one, as a plugin or extension lists them (`uploads` in its config.js).
  Each has a preview of what is in use, and buttons to download the file and to upload one. The second is disabled where the files cannot be changed.
-->
<script>
  // [{ key, label, accept, maxFileBytes, previewAt }], from the configuration; previewAt: for an animated picture that ends
  // with nothing, the preview is a still of it, taken after this number of seconds
  export let items = [];
  // key -> { url, video, status, canDownload, canUpload }, from the listUploads action
  export let states = {};
  // why the files cannot be changed, above the list
  export let note = '';
  // more buttons, for the whole list
  export let actions = [];
  // runs an action definition, as the other buttons of the dialog do
  export let run;
  // the texts of the home page, by key
  export let t;

  const upload = (item) => run({
    action: 'uploadFile', upload: true, confirmOverwrite: true, accept: item.accept, maxFileBytes: item.maxFileBytes,
    params: { uploadKey: item.key }
  });
  const download = (item) => run({ action: 'downloadUpload', download: true, params: { uploadKey: item.key } });

  function still(image, seconds) {
    if (seconds === undefined) return {};
    let timer;
    image.addEventListener('load', () => {
      timer = setTimeout(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 384;
        canvas.height = Math.round(384 * image.naturalHeight / image.naturalWidth) || 216;
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        image.src = canvas.toDataURL();
      }, seconds * 1000);
    }, { once: true });
    return { destroy: () => clearTimeout(timer) };
  }
</script>

{#if note}<p class="upload-note">{note}</p>{/if}
<div class="upload-list">
  {#each items as item (item.key)}
    {@const state = states[item.key] || {}}
    <div class="upload-item">
      <div class="upload-preview">
        {#if state.url && state.video}
          {#key state.url}
            <!-- the middle of a video says more than its first picture, which is often empty -->
            <video src={state.url} muted playsinline preload="metadata" on:loadedmetadata={(event) => { event.currentTarget.currentTime = event.currentTarget.duration / 2; }}></video>
          {/key}
        {:else if state.url}
          {#key state.url}
            <img src={state.url} alt="" use:still={item.previewAt} />
          {/key}
        {/if}
      </div>
      <div class="upload-text">
        <span>{item.label || item.key}</span>
        <span class="upload-status">{state.status || ''}</span>
      </div>
      <button type="button" class="lumo-btn lumo-btn-secondary" title={t('Tracker.Home.DownloadFile')} disabled={!state.canDownload} on:click={() => download(item)}>{t('Download')}</button>
      <button type="button" class="lumo-btn lumo-btn-secondary" title={t('Tracker.Home.ReplaceFile', item.accept || t('Tracker.Home.AnyType'))} disabled={!state.canUpload} on:click={() => upload(item)}>{t('Tracker.Home.Upload')}</button>
    </div>
  {/each}
</div>
{#if actions.length > 0}
  <div class="upload-actions">
    {#each actions as actionDef}
      <button type="button" class="lumo-btn lumo-btn-secondary" title={actionDef.title || actionDef.label} on:click={() => run(actionDef)}>{actionDef.label}</button>
    {/each}
  </div>
{/if}

<style>
  .upload-note {
    margin: 0 0 var(--lumo-space-m);
  }

  .upload-list {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(24rem, 1fr));
    gap: var(--lumo-space-s) var(--lumo-space-l);
  }

  .upload-item {
    display: flex;
    align-items: center;
    gap: var(--lumo-space-xs);
  }

  /* gray squares show what is transparent */
  .upload-preview {
    flex: none;
    width: 96px;
    height: 54px;
    border-radius: var(--lumo-border-radius-m);
    overflow: hidden;
    background: repeating-conic-gradient(#666 0 25%, #888 0 50%) 0 0 / 12px 12px;
  }

  .upload-preview img,
  .upload-preview video {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .upload-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .upload-status {
    color: var(--lumo-secondary-text-color);
    font-size: 0.85em;
  }

  .upload-actions {
    margin-top: var(--lumo-space-m);
  }
</style>
