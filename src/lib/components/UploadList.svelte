<!--
  The files that can be replaced by uploading one, as a plugin or extension lists them (`uploads` in its config.js).
  Each has a preview of what is in use, and buttons to upload a file or go back to the original.
-->
<script>
  // [{ key, label, accept, maxFileBytes }], from the configuration
  export let items = [];
  // key -> { url, video, uploaded }, from the listUploads action
  export let states = {};
  // more buttons, for the whole list
  export let actions = [];
  // runs an action definition, as the other buttons of the dialog do
  export let run;

  const upload = (item) => run({
    action: 'uploadFile', upload: true, confirmOverwrite: true, accept: item.accept, maxFileBytes: item.maxFileBytes,
    params: { uploadKey: item.key }
  });
  const reset = (item) => run({ action: 'resetUpload', params: { uploadKey: item.key } });
</script>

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
          <img src={state.url} alt="" />
        {/if}
      </div>
      <div class="upload-text">
        <span>{item.label || item.key}</span>
        <span class="upload-status">{state.uploaded ? 'Uploaded' : 'Original'}</span>
      </div>
      <button type="button" class="lumo-btn lumo-btn-secondary" title="Replace by a file ({item.accept || 'any type'})" on:click={() => upload(item)}>Upload</button>
      <button type="button" class="lumo-btn lumo-btn-secondary" title="Delete the uploaded file and use the original again" disabled={!state.uploaded} on:click={() => reset(item)}>Reset</button>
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
