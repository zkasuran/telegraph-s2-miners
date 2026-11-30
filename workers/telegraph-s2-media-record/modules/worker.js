var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// node_modules/@contentauth/c2pa-wasm/pkg/c2pa.js
var WasmBuilder = class _WasmBuilder {
  static {
    __name(this, "WasmBuilder");
  }
  static __wrap(ptr) {
    const obj = Object.create(_WasmBuilder.prototype);
    obj.__wbg_ptr = ptr;
    WasmBuilderFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    WasmBuilderFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_wasmbuilder_free(ptr, 0);
  }
  /**
   * Add an action to the manifest's `Actions` assertion.
   * @param {any} action
   */
  addAction(action) {
    const ret = wasm.wasmbuilder_addAction(this.__wbg_ptr, action);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Add an assertion to the manifest under `label` with the given `data`.
   * @param {string} label
   * @param {any} data
   */
  addAssertion(label, data) {
    const ptr0 = passStringToWasm0(label, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_addAssertion(this.__wbg_ptr, ptr0, len0, data);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Add an ingredient to the manifest from a JSON ingredient definition and a [`Blob`].
   *
   * # Arguments
   * * `ingredient_json` - A JSON string representing the ingredient. This ingredient is merged with the ingredient specified in the `stream` argument, and these values take precedence.
   * * `format` - The format of the ingredient.
   * * `blob` - A [`Blob`] representing an asset which should be included as an ingredient.
   * @param {string} json
   * @param {string} format
   * @param {Blob} blob
   * @returns {Promise<void>}
   */
  addIngredientFromBlob(json2, format, blob) {
    const ptr0 = passStringToWasm0(json2, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_addIngredientFromBlob(this.__wbg_ptr, ptr0, len0, ptr1, len1, blob);
    return ret;
  }
  /**
   * Add an ingredient to the manifest from a JSON ingredient definition without a blob
   *
   * # Arguments
   * * `ingredient_json` - A JSON string representing the ingredient.
   * @param {string} json
   */
  addIngredient(json2) {
    const ptr0 = passStringToWasm0(json2, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_addIngredient(this.__wbg_ptr, ptr0, len0);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Add a redaction for a JUMBF URI with the given reason.
   *
   * Adds the URI to the builder's redaction list and appends a `c2pa.redacted` action
   * with the reason and URI parameter, as required by the C2PA spec.
   * @param {string} uri
   * @param {any} reason
   */
  addRedaction(uri, reason) {
    const ptr0 = passStringToWasm0(uri, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_addRedaction(this.__wbg_ptr, ptr0, len0, reason);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Add a [`Blob`] to the manifest as a resource. The ID must match an identifier in the manifest.
   * @param {string} id
   * @param {Blob} blob
   */
  addResourceFromBlob(id, blob) {
    const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_addResourceFromBlob(this.__wbg_ptr, ptr0, len0, blob);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Retains actions and ingredients together in one step, per
   * `Builder::filter_actions_and_ingredients`. `action_indices`/`ingredient_indices` are
   * 0-based indices into [`Self::get_definition`]'s `c2pa.actions` assertion / `ingredients`
   * array, resolved on the JS side for the same reason as [`Self::filter_actions_at`].
   *
   * `rescue_ingredient` (driven by `ingredient_indices`) is evaluated for every ingredient
   * first; any action referencing an ingredient it would rescue is force-kept regardless of
   * `keep_action`.
   * @param {Uint32Array} action_indices
   * @param {Uint32Array} ingredient_indices
   */
  filterActionsAndIngredientsAt(action_indices, ingredient_indices) {
    const ptr0 = passArray32ToWasm0(action_indices, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(ingredient_indices, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_filterActionsAndIngredientsAt(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Retains only the actions at the given 0-based indices into the actions currently returned
   * by [`Self::get_definition`]'s `c2pa.actions` assertion.
   *
   * The inception action, `c2pa.created` or `c2pa.opened`, is always kept regardless of
   * `indices`, and is moved to index 0 if needed, so the manifest stays valid per the C2PA
   * spec. Sets `allActionsIncluded = false` when anything is removed.
   *
   * Indices are resolved on the JS side, rather than accepting a predicate here, because the
   * builder lives in a worker and JS callbacks can't be invoked synchronously across that
   * boundary.
   *
   * This does not touch ingredients. Call [`Self::filter_ingredients_at`] with an empty list
   * to drop all orphans afterwards if you also want to drop ingredients now orphaned by the
   * removed actions.
   * @param {Uint32Array} indices
   */
  filterActionsAt(indices) {
    const ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_filterActionsAt(this.__wbg_ptr, ptr0, len0);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Retains ingredients, rescuing an otherwise-orphaned ingredient when its 0-based index into
   * [`Self::get_definition`]'s `ingredients` array is present in `indices`. Referenced and
   * `parentOf` ingredients are always kept, per `Builder::filter_ingredients`; `indices` can
   * only rescue an orphan, never drop a referenced or lineage ingredient.
   *
   * See [`Self::filter_actions_at`] for why this takes indices rather than a predicate.
   * @param {Uint32Array} indices
   */
  filterIngredientsAt(indices) {
    const ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_filterIngredientsAt(this.__wbg_ptr, ptr0, len0);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Attempts to create a new `WasmBuilder` from a builder archive.
   * Optionally accepts a context JSON string to configure the builder.
   * @param {Blob} archive
   * @param {string | null} [context_json]
   * @returns {WasmBuilder}
   */
  static fromArchive(archive, context_json) {
    var ptr0 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_fromArchive(archive, ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return _WasmBuilder.__wrap(ret[0]);
  }
  /**
   * Attempts to create a new `WasmBuilder` from a JSON ManifestDefinition string.
   * Optionally accepts a context JSON string to configure the builder.
   * @param {string} json
   * @param {string | null} [context_json]
   * @returns {WasmBuilder}
   */
  static fromJson(json2, context_json) {
    const ptr0 = passStringToWasm0(json2, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    var ptr1 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_fromJson(ptr0, len0, ptr1, len1);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return _WasmBuilder.__wrap(ret[0]);
  }
  /**
   * Get the current manifest definition.
   * @returns {string}
   */
  getDefinition() {
    const ret = wasm.wasmbuilder_getDefinition(this.__wbg_ptr);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return takeFromExternrefTable0(ret[0]);
  }
  /**
   * Creates a new `WasmBuilder` with a minimal manifest definition.
   * Optionally accepts a context JSON string to configure the builder.
   * @param {string | null} [context_json]
   * @returns {WasmBuilder}
   */
  static new(context_json) {
    var ptr0 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_new(ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return _WasmBuilder.__wrap(ret[0]);
  }
  /**
   * Sets the builder "intent."
   * @param {any} json_intent
   */
  setIntent(json_intent) {
    const ret = wasm.wasmbuilder_setIntent(this.__wbg_ptr, json_intent);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Sets the state of the no_embed flag.
   * @param {boolean} no_embed
   */
  setNoEmbed(no_embed) {
    wasm.wasmbuilder_setNoEmbed(this.__wbg_ptr, no_embed);
  }
  /**
   * Sets the remote_url for a remote manifest.
   *
   * The URL must return the manifest data and is injected into the destination asset when signing.
   * For remote-only manifests, set the `no_embed` flag to `true`.
   * @param {string} url
   */
  setRemoteUrl(url) {
    const ptr0 = passStringToWasm0(url, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    wasm.wasmbuilder_setRemoteUrl(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * Sets a thumbnail from a [`Blob`] to be included in the manifest. The thumbnail should represent the asset being signed.
   * @param {string} format
   * @param {Blob} blob
   */
  setThumbnailFromBlob(format, blob) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_setThumbnailFromBlob(this.__wbg_ptr, ptr0, len0, blob);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Sign an asset using the provided SignerDefinition, format, and source Blob.
   * Use this method to get both the manifest bytes and the bytes of the signed asset.
   *
   * See [`Self::sign`] for `identity_assertions`.
   * @param {SignerDefinition} signer_definition
   * @param {any} identity_assertions
   * @param {string} format
   * @param {Blob} source
   * @returns {Promise<any>}
   */
  signAndGetManifestBytes(signer_definition, identity_assertions, format, source) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_signAndGetManifestBytes(this.__wbg_ptr, signer_definition, identity_assertions, ptr0, len0, source);
    return ret;
  }
  /**
   * Sign an asset using the provided SignerDefinition, format, and source Blob.
   *
   * `identity_assertions` is an array of `IdentityAssertionDefinition` (see
   * `wasm_identity_assertion`'s typescript_custom_section); pass an empty
   * array when no CAWG identity assertions are requested.
   * @param {SignerDefinition} signer_definition
   * @param {any} identity_assertions
   * @param {string} format
   * @param {Blob} source
   * @returns {Promise<Uint8Array>}
   */
  sign(signer_definition, identity_assertions, format, source) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_sign(this.__wbg_ptr, signer_definition, identity_assertions, ptr0, len0, source);
    return ret;
  }
  /**
   * "Save" a builder to an archive.
   * @returns {Uint8Array}
   */
  toArchive() {
    const ret = wasm.wasmbuilder_toArchive(this.__wbg_ptr);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return takeFromExternrefTable0(ret[0]);
  }
  /**
   * Replaces the actions in the `c2pa.actions`/`c2pa.actions.v2` assertions with
   * `action_groups`, computed on the JS side (see [`Self::filter_actions_at`]).
   * `softwareAgents`/`allActionsIncluded`/`templates`/`metadata` are preserved as-is.
   *
   * A manifest can carry more than one actions assertion (the created-list and gathered-list
   * entries are distinct assertions), so `action_groups` is a list-of-lists: one entry per
   * actions assertion, in the same positional order this binding enumerates them.
   *
   * Each assertion is rewritten in place, which keeps its label, `created` flag, `kind`, and
   * position in the assertion list — mirroring `Builder::filter_actions` in c2pa-rs. A group
   * that is empty drops its assertion rather than writing an invalid empty actions array.
   * No-op if there is no actions assertion. Use `add_action` for those.
   *
   * All fallible work runs before any mutation, so a failure never leaves a partially-rewritten
   * builder. An existing but malformed actions assertion is surfaced as an error rather than
   * silently replaced.
   *
   * The groups are written back verbatim: they are not validated or reordered, and unlike
   * [`Self::filter_actions_at`] the inception action is not force-kept. A caller that drops
   * `c2pa.created`/`c2pa.opened` or moves it out of first position can produce an actions
   * array that fails validation at signing time.
   * @param {any} action_groups
   */
  updateActionsAt(action_groups) {
    const ret = wasm.wasmbuilder_updateActionsAt(this.__wbg_ptr, action_groups);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Replaces the data of every assertion with an exact matching label, in positional order.
   * The label, kind, created flag, and assertion position remain unchanged.
   * @param {string} label
   * @param {any} data
   */
  updateAssertionsAt(label, data) {
    const ptr0 = passStringToWasm0(label, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_updateAssertionsAt(this.__wbg_ptr, ptr0, len0, data);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Updates a (known) property in the manifest definition.
   * @param {string} property
   * @param {any} value
   */
  updateManifestProperty(property, value) {
    const ptr0 = passStringToWasm0(property, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmbuilder_updateManifestProperty(this.__wbg_ptr, ptr0, len0, value);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
};
if (Symbol.dispose) WasmBuilder.prototype[Symbol.dispose] = WasmBuilder.prototype.free;
var WasmReader = class _WasmReader {
  static {
    __name(this, "WasmReader");
  }
  static __wrap(ptr) {
    const obj = Object.create(_WasmReader.prototype);
    obj.__wbg_ptr = ptr;
    WasmReaderFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    WasmReaderFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_wasmreader_free(ptr, 0);
  }
  /**
   * Returns the label of the asset's active manifest.
   * @returns {string | undefined}
   */
  activeLabel() {
    const ret = wasm.wasmreader_activeLabel(this.__wbg_ptr);
    let v1;
    if (ret[0] !== 0) {
      v1 = getStringFromWasm0(ret[0], ret[1]);
      wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v1;
  }
  /**
   * Returns the asset's active manifest.
   * @returns {any}
   */
  activeManifest() {
    const ret = wasm.wasmreader_activeManifest(this.__wbg_ptr);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return takeFromExternrefTable0(ret[0]);
  }
  /**
   * Returns the asset's manifest store as crJSON.
   * @returns {string}
   */
  crJson() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.wasmreader_crJson(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * Attempts to create a new `WasmReader` from an asset format, a `Blob` of the bytes of the initial segment, and a fragment `Blob`.
   * Optionally accepts a context JSON string to configure the reader.
   * @param {string} format
   * @param {Blob} init
   * @param {Blob} fragment
   * @param {string | null} [context_json]
   * @returns {Promise<WasmReader>}
   */
  static fromBlobFragment(format, init, fragment, context_json) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    var ptr1 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmreader_fromBlobFragment(ptr0, len0, init, fragment, ptr1, len1);
    return ret;
  }
  /**
   * Attempts to create a new `WasmReader` from an asset format and `Blob` of the asset's bytes.
   * Optionally accepts a context JSON string to configure the reader.
   * @param {string} format
   * @param {Blob} blob
   * @param {string | null} [context_json]
   * @returns {Promise<WasmReader>}
   */
  static fromBlob(format, blob, context_json) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    var ptr1 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmreader_fromBlob(ptr0, len0, blob, ptr1, len1);
    return ret;
  }
  /**
   * Attempts to create a new `WasmReader` from an asset format and the asset's raw bytes.
   *
   * Unlike [`WasmReader::from_blob`], this entry point does not use any browser-only Web
   * APIs (`Blob`, `FileReaderSync`). The bytes are read from an in-memory [`Cursor`], which
   * implements [`Read`] + [`Seek`], so this can be called from non-browser JavaScript
   * runtimes such as Node.js, Deno, Bun, and Cloudflare Workers (workerd).
   *
   * Optionally accepts a context JSON string to configure the reader.
   * @param {string} format
   * @param {Uint8Array} bytes
   * @param {string | null} [context_json]
   * @returns {Promise<WasmReader>}
   */
  static fromBytes(format, bytes, context_json) {
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    var ptr2 = isLikeNone(context_json) ? 0 : passStringToWasm0(context_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len2 = WASM_VECTOR_LEN;
    const ret = wasm.wasmreader_fromBytes(ptr0, len0, ptr1, len1, ptr2, len2);
    return ret;
  }
  /**
   * Returns a JSON representation of the asset's manifest store.
   * @returns {string}
   */
  json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.wasmreader_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * Returns the asset's manifest store.
   * @returns {any}
   */
  manifestStore() {
    const ret = wasm.wasmreader_manifestStore(this.__wbg_ptr);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return takeFromExternrefTable0(ret[0]);
  }
  /**
   * Accepts a URI reference to a binary object in the resource store and returns a `js_sys::Uint8Array` containing the resource's bytes.
   * @param {string} uri
   * @returns {Uint8Array}
   */
  resourceToBytes(uri) {
    const ptr0 = passStringToWasm0(uri, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmreader_resourceToBytes(this.__wbg_ptr, ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return takeFromExternrefTable0(ret[0]);
  }
};
if (Symbol.dispose) WasmReader.prototype[Symbol.dispose] = WasmReader.prototype.free;
var WasmSigner = class _WasmSigner {
  static {
    __name(this, "WasmSigner");
  }
  static __wrap(ptr) {
    const obj = Object.create(_WasmSigner.prototype);
    obj.__wbg_ptr = ptr;
    WasmSignerFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    WasmSignerFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_wasmsigner_free(ptr, 0);
  }
  /**
   * Attempt to create a new [`WasmSigner`] from a SignerDefinition.
   * @param {SignerDefinition} def
   * @returns {WasmSigner}
   */
  static fromDefinition(def) {
    const ret = wasm.wasmsigner_fromDefinition(def);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return _WasmSigner.__wrap(ret[0]);
  }
};
if (Symbol.dispose) WasmSigner.prototype[Symbol.dispose] = WasmSigner.prototype.free;
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg_Error_30c8987f7c2ed4e2: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = Error(getStringFromWasm0(arg0, arg1));
      return ret;
    }, "__wbg_Error_30c8987f7c2ed4e2"),
    __wbg_Number_14af1003b8dd5ead: /* @__PURE__ */ __name(function(arg0) {
      const ret = Number(arg0);
      return ret;
    }, "__wbg_Number_14af1003b8dd5ead"),
    __wbg_String_8564e559799eccda: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = String(arg1);
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    }, "__wbg_String_8564e559799eccda"),
    __wbg___wbindgen_bigint_get_as_i64_a2383202b9353e4c: /* @__PURE__ */ __name(function(arg0, arg1) {
      const v = arg1;
      const ret = typeof v === "bigint" ? v : void 0;
      getDataViewMemory0().setBigInt64(arg0 + 8 * 1, isLikeNone(ret) ? BigInt(0) : ret, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, !isLikeNone(ret), true);
    }, "__wbg___wbindgen_bigint_get_as_i64_a2383202b9353e4c"),
    __wbg___wbindgen_boolean_get_5b446f51afd21013: /* @__PURE__ */ __name(function(arg0) {
      const v = arg0;
      const ret = typeof v === "boolean" ? v : void 0;
      return isLikeNone(ret) ? 16777215 : ret ? 1 : 0;
    }, "__wbg___wbindgen_boolean_get_5b446f51afd21013"),
    __wbg___wbindgen_debug_string_4687d8d8c2017d52: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = debugString(arg1);
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    }, "__wbg___wbindgen_debug_string_4687d8d8c2017d52"),
    __wbg___wbindgen_in_92f62ee1427d9e49: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0 in arg1;
      return ret;
    }, "__wbg___wbindgen_in_92f62ee1427d9e49"),
    __wbg___wbindgen_is_bigint_b123553bed3bb382: /* @__PURE__ */ __name(function(arg0) {
      const ret = typeof arg0 === "bigint";
      return ret;
    }, "__wbg___wbindgen_is_bigint_b123553bed3bb382"),
    __wbg___wbindgen_is_function_1f9d30630b8b1d3d: /* @__PURE__ */ __name(function(arg0) {
      const ret = typeof arg0 === "function";
      return ret;
    }, "__wbg___wbindgen_is_function_1f9d30630b8b1d3d"),
    __wbg___wbindgen_is_null_e343b7d08827ba72: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0 === null;
      return ret;
    }, "__wbg___wbindgen_is_null_e343b7d08827ba72"),
    __wbg___wbindgen_is_object_3c45d4f2dde4e749: /* @__PURE__ */ __name(function(arg0) {
      const val = arg0;
      const ret = typeof val === "object" && val !== null;
      return ret;
    }, "__wbg___wbindgen_is_object_3c45d4f2dde4e749"),
    __wbg___wbindgen_is_string_90b56bc79aad6f6c: /* @__PURE__ */ __name(function(arg0) {
      const ret = typeof arg0 === "string";
      return ret;
    }, "__wbg___wbindgen_is_string_90b56bc79aad6f6c"),
    __wbg___wbindgen_is_undefined_8865fb403f8fe9d8: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0 === void 0;
      return ret;
    }, "__wbg___wbindgen_is_undefined_8865fb403f8fe9d8"),
    __wbg___wbindgen_jsval_eq_02babf21faa37971: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0 === arg1;
      return ret;
    }, "__wbg___wbindgen_jsval_eq_02babf21faa37971"),
    __wbg___wbindgen_jsval_loose_eq_677f21e468d6b461: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0 == arg1;
      return ret;
    }, "__wbg___wbindgen_jsval_loose_eq_677f21e468d6b461"),
    __wbg___wbindgen_number_get_2e0e7dee9f701a71: /* @__PURE__ */ __name(function(arg0, arg1) {
      const obj = arg1;
      const ret = typeof obj === "number" ? obj : void 0;
      getDataViewMemory0().setFloat64(arg0 + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, !isLikeNone(ret), true);
    }, "__wbg___wbindgen_number_get_2e0e7dee9f701a71"),
    __wbg___wbindgen_string_get_0380ccaa2f57f0d9: /* @__PURE__ */ __name(function(arg0, arg1) {
      const obj = arg1;
      const ret = typeof obj === "string" ? obj : void 0;
      var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      var len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    }, "__wbg___wbindgen_string_get_0380ccaa2f57f0d9"),
    __wbg___wbindgen_throw_41e9ee4f547fc59a: /* @__PURE__ */ __name(function(arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    }, "__wbg___wbindgen_throw_41e9ee4f547fc59a"),
    __wbg__wbg_cb_unref_dcc1a90847f04c41: /* @__PURE__ */ __name(function(arg0) {
      arg0._wbg_cb_unref();
    }, "__wbg__wbg_cb_unref_dcc1a90847f04c41"),
    __wbg_abort_334e7f918b7c5047: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.abort(arg1);
    }, "__wbg_abort_334e7f918b7c5047"),
    __wbg_abort_f78b99d80248bacb: /* @__PURE__ */ __name(function(arg0) {
      arg0.abort();
    }, "__wbg_abort_f78b99d80248bacb"),
    __wbg_append_1938ed58fb5613b8: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1, arg2, arg3, arg4) {
        arg0.append(getStringFromWasm0(arg1, arg2), getStringFromWasm0(arg3, arg4));
      }, arguments);
    }, "__wbg_append_1938ed58fb5613b8"),
    __wbg_arrayBuffer_f07be74819944ea2: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0) {
        const ret = arg0.arrayBuffer();
        return ret;
      }, arguments);
    }, "__wbg_arrayBuffer_f07be74819944ea2"),
    __wbg_byteLength_9f985b8373f1f3fe: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.byteLength;
      return ret;
    }, "__wbg_byteLength_9f985b8373f1f3fe"),
    __wbg_call_187d372bd5fdd4aa: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = arg0.call(arg1, arg2);
        return ret;
      }, arguments);
    }, "__wbg_call_187d372bd5fdd4aa"),
    __wbg_call_6137034ef55c9d0f: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        const ret = arg0.call(arg1);
        return ret;
      }, arguments);
    }, "__wbg_call_6137034ef55c9d0f"),
    __wbg_clearTimeout_6b8d9a38b9263d65: /* @__PURE__ */ __name(function(arg0) {
      const ret = clearTimeout(arg0);
      return ret;
    }, "__wbg_clearTimeout_6b8d9a38b9263d65"),
    __wbg_crypto_38df2bab126b63dc: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.crypto;
      return ret;
    }, "__wbg_crypto_38df2bab126b63dc"),
    __wbg_done_b41a1d26cdb37fb6: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.done;
      return ret;
    }, "__wbg_done_b41a1d26cdb37fb6"),
    __wbg_entries_fb6397112b1de25f: /* @__PURE__ */ __name(function(arg0) {
      const ret = Object.entries(arg0);
      return ret;
    }, "__wbg_entries_fb6397112b1de25f"),
    __wbg_error_757e9472f8410341: /* @__PURE__ */ __name(function(arg0, arg1) {
      let deferred0_0;
      let deferred0_1;
      try {
        deferred0_0 = arg0;
        deferred0_1 = arg1;
        console.error(getStringFromWasm0(arg0, arg1));
      } finally {
        wasm.__wbindgen_free(deferred0_0, deferred0_1, 1);
      }
    }, "__wbg_error_757e9472f8410341"),
    __wbg_fetch_9dad4fe911207b37: /* @__PURE__ */ __name(function(arg0) {
      const ret = fetch(arg0);
      return ret;
    }, "__wbg_fetch_9dad4fe911207b37"),
    __wbg_fetch_efc64baf325b084d: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0.fetch(arg1);
      return ret;
    }, "__wbg_fetch_efc64baf325b084d"),
    __wbg_from_296ca31f8d0f1c52: /* @__PURE__ */ __name(function(arg0) {
      const ret = Array.from(arg0);
      return ret;
    }, "__wbg_from_296ca31f8d0f1c52"),
    __wbg_getRandomValues_436a51d0629d84e1: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        globalThis.crypto.getRandomValues(getArrayU8FromWasm0(arg0, arg1));
      }, arguments);
    }, "__wbg_getRandomValues_436a51d0629d84e1"),
    __wbg_getRandomValues_a608c4436c19407a: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        globalThis.crypto.getRandomValues(getArrayU8FromWasm0(arg0, arg1));
      }, arguments);
    }, "__wbg_getRandomValues_a608c4436c19407a"),
    __wbg_getRandomValues_a678b7300e8ed57f: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        globalThis.crypto.getRandomValues(getArrayU8FromWasm0(arg0, arg1));
      }, arguments);
    }, "__wbg_getRandomValues_a678b7300e8ed57f"),
    __wbg_getRandomValues_c44a50d8cfdaebeb: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        arg0.getRandomValues(arg1);
      }, arguments);
    }, "__wbg_getRandomValues_c44a50d8cfdaebeb"),
    __wbg_getTime_f5a55efff2585d5d: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.getTime();
      return ret;
    }, "__wbg_getTime_f5a55efff2585d5d"),
    __wbg_get_31af05bd4842a84f: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        const ret = Reflect.get(arg0, arg1);
        return ret;
      }, arguments);
    }, "__wbg_get_31af05bd4842a84f"),
    __wbg_get_658f6698067d9515: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        const ret = Reflect.get(arg0, arg1);
        return ret;
      }, arguments);
    }, "__wbg_get_658f6698067d9515"),
    __wbg_get_6c896e0571ddae51: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0[arg1 >>> 0];
      return ret;
    }, "__wbg_get_6c896e0571ddae51"),
    __wbg_get_unchecked_288889d017702237: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0[arg1 >>> 0];
      return ret;
    }, "__wbg_get_unchecked_288889d017702237"),
    __wbg_get_with_ref_key_6412cf3094599694: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0[arg1];
      return ret;
    }, "__wbg_get_with_ref_key_6412cf3094599694"),
    __wbg_has_5d6706e5209576c1: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        const ret = Reflect.has(arg0, arg1);
        return ret;
      }, arguments);
    }, "__wbg_has_5d6706e5209576c1"),
    __wbg_headers_eba93595f8944c2f: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.headers;
      return ret;
    }, "__wbg_headers_eba93595f8944c2f"),
    __wbg_instanceof_ArrayBuffer_a99f175873e5d9b8: /* @__PURE__ */ __name(function(arg0) {
      let result;
      try {
        result = arg0 instanceof ArrayBuffer;
      } catch (_) {
        result = false;
      }
      const ret = result;
      return ret;
    }, "__wbg_instanceof_ArrayBuffer_a99f175873e5d9b8"),
    __wbg_instanceof_Map_b2611749102d7ba3: /* @__PURE__ */ __name(function(arg0) {
      let result;
      try {
        result = arg0 instanceof Map;
      } catch (_) {
        result = false;
      }
      const ret = result;
      return ret;
    }, "__wbg_instanceof_Map_b2611749102d7ba3"),
    __wbg_instanceof_Promise_e1dc6893aa1ece28: /* @__PURE__ */ __name(function(arg0) {
      let result;
      try {
        result = arg0 instanceof Promise;
      } catch (_) {
        result = false;
      }
      const ret = result;
      return ret;
    }, "__wbg_instanceof_Promise_e1dc6893aa1ece28"),
    __wbg_instanceof_Response_b8758567269c30b2: /* @__PURE__ */ __name(function(arg0) {
      let result;
      try {
        result = arg0 instanceof Response;
      } catch (_) {
        result = false;
      }
      const ret = result;
      return ret;
    }, "__wbg_instanceof_Response_b8758567269c30b2"),
    __wbg_instanceof_Uint8Array_828cef2aaacafc31: /* @__PURE__ */ __name(function(arg0) {
      let result;
      try {
        result = arg0 instanceof Uint8Array;
      } catch (_) {
        result = false;
      }
      const ret = result;
      return ret;
    }, "__wbg_instanceof_Uint8Array_828cef2aaacafc31"),
    __wbg_isArray_e15a2ff68ffdbef2: /* @__PURE__ */ __name(function(arg0) {
      const ret = Array.isArray(arg0);
      return ret;
    }, "__wbg_isArray_e15a2ff68ffdbef2"),
    __wbg_isSafeInteger_717808ad6a54bd9e: /* @__PURE__ */ __name(function(arg0) {
      const ret = Number.isSafeInteger(arg0);
      return ret;
    }, "__wbg_isSafeInteger_717808ad6a54bd9e"),
    __wbg_iterator_e3c31c892080e444: /* @__PURE__ */ __name(function() {
      const ret = Symbol.iterator;
      return ret;
    }, "__wbg_iterator_e3c31c892080e444"),
    __wbg_length_7f3c00c40364105e: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.length;
      return ret;
    }, "__wbg_length_7f3c00c40364105e"),
    __wbg_length_d4bdea10311bd9cf: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.length;
      return ret;
    }, "__wbg_length_d4bdea10311bd9cf"),
    __wbg_msCrypto_bd5a034af96bcba6: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.msCrypto;
      return ret;
    }, "__wbg_msCrypto_bd5a034af96bcba6"),
    __wbg_new_0_72d020f0c63443d4: /* @__PURE__ */ __name(function() {
      const ret = /* @__PURE__ */ new Date();
      return ret;
    }, "__wbg_new_0_72d020f0c63443d4"),
    __wbg_new_1dbf7428bba60a42: /* @__PURE__ */ __name(function(arg0) {
      const ret = new Uint8Array(arg0);
      return ret;
    }, "__wbg_new_1dbf7428bba60a42"),
    __wbg_new_227d7c05414eb861: /* @__PURE__ */ __name(function() {
      const ret = new Error();
      return ret;
    }, "__wbg_new_227d7c05414eb861"),
    __wbg_new_28744009d011f847: /* @__PURE__ */ __name(function() {
      const ret = /* @__PURE__ */ new Map();
      return ret;
    }, "__wbg_new_28744009d011f847"),
    __wbg_new_2e41357094e99294: /* @__PURE__ */ __name(function() {
      return handleError(function() {
        const ret = new AbortController();
        return ret;
      }, arguments);
    }, "__wbg_new_2e41357094e99294"),
    __wbg_new_617a8cdb8bb1130e: /* @__PURE__ */ __name(function() {
      const ret = new Object();
      return ret;
    }, "__wbg_new_617a8cdb8bb1130e"),
    __wbg_new_83ca405eae412a62: /* @__PURE__ */ __name(function() {
      return handleError(function() {
        const ret = new Headers();
        return ret;
      }, arguments);
    }, "__wbg_new_83ca405eae412a62"),
    __wbg_new_9ffe4dece67ce9fc: /* @__PURE__ */ __name(function() {
      return handleError(function() {
        const ret = new FileReaderSync();
        return ret;
      }, arguments);
    }, "__wbg_new_9ffe4dece67ce9fc"),
    __wbg_new_ee2291f50781bf1d: /* @__PURE__ */ __name(function() {
      const ret = new Array();
      return ret;
    }, "__wbg_new_ee2291f50781bf1d"),
    __wbg_new_from_slice_9a868026ffa4208a: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = new Uint8Array(getArrayU8FromWasm0(arg0, arg1));
      return ret;
    }, "__wbg_new_from_slice_9a868026ffa4208a"),
    __wbg_new_typed_b01cb72a8af741a3: /* @__PURE__ */ __name(function(arg0, arg1) {
      try {
        var state0 = { a: arg0, b: arg1 };
        var cb0 = /* @__PURE__ */ __name((arg02, arg12) => {
          const a = state0.a;
          state0.a = 0;
          try {
            return wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined_______true_(a, state0.b, arg02, arg12);
          } finally {
            state0.a = a;
          }
        }, "cb0");
        const ret = new Promise(cb0);
        return ret;
      } finally {
        state0.a = 0;
      }
    }, "__wbg_new_typed_b01cb72a8af741a3"),
    __wbg_new_with_length_3da0ad195f6f63ba: /* @__PURE__ */ __name(function(arg0) {
      const ret = new Uint8Array(arg0 >>> 0);
      return ret;
    }, "__wbg_new_with_length_3da0ad195f6f63ba"),
    __wbg_new_with_str_and_init_4618dee4e950224f: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = new Request(getStringFromWasm0(arg0, arg1), arg2);
        return ret;
      }, arguments);
    }, "__wbg_new_with_str_and_init_4618dee4e950224f"),
    __wbg_next_33784799010f1bbe: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.next;
      return ret;
    }, "__wbg_next_33784799010f1bbe"),
    __wbg_next_f4aac29c42af995c: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0) {
        const ret = arg0.next();
        return ret;
      }, arguments);
    }, "__wbg_next_f4aac29c42af995c"),
    __wbg_node_84ea875411254db1: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.node;
      return ret;
    }, "__wbg_node_84ea875411254db1"),
    __wbg_now_aa4ccb83129e9e55: /* @__PURE__ */ __name(function() {
      const ret = Date.now();
      return ret;
    }, "__wbg_now_aa4ccb83129e9e55"),
    __wbg_process_44c7a14e11e9f69e: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.process;
      return ret;
    }, "__wbg_process_44c7a14e11e9f69e"),
    __wbg_prototypesetcall_bc27214492979395: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      Uint8Array.prototype.set.call(getArrayU8FromWasm0(arg0, arg1), arg2);
    }, "__wbg_prototypesetcall_bc27214492979395"),
    __wbg_queueMicrotask_9833f9a49df95a49: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.queueMicrotask;
      return ret;
    }, "__wbg_queueMicrotask_9833f9a49df95a49"),
    __wbg_queueMicrotask_a72f977e97f23c5f: /* @__PURE__ */ __name(function(arg0) {
      queueMicrotask(arg0);
    }, "__wbg_queueMicrotask_a72f977e97f23c5f"),
    __wbg_randomFillSync_6c25eac9869eb53c: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        arg0.randomFillSync(arg1);
      }, arguments);
    }, "__wbg_randomFillSync_6c25eac9869eb53c"),
    __wbg_readAsArrayBuffer_14bc98cc9cdf7c0b: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1) {
        const ret = arg0.readAsArrayBuffer(arg1);
        return ret;
      }, arguments);
    }, "__wbg_readAsArrayBuffer_14bc98cc9cdf7c0b"),
    __wbg_require_b4edbdcf3e2a1ef0: /* @__PURE__ */ __name(function() {
      return handleError(function() {
        const ret = module.require;
        return ret;
      }, arguments);
    }, "__wbg_require_b4edbdcf3e2a1ef0"),
    __wbg_resolve_0076e10020304ede: /* @__PURE__ */ __name(function(arg0) {
      const ret = Promise.resolve(arg0);
      return ret;
    }, "__wbg_resolve_0076e10020304ede"),
    __wbg_setTimeout_f757f00851f76c42: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = setTimeout(arg0, arg1);
      return ret;
    }, "__wbg_setTimeout_f757f00851f76c42"),
    __wbg_set_575d3ddb70fe831d: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      arg0.set(getArrayU8FromWasm0(arg1, arg2));
    }, "__wbg_set_575d3ddb70fe831d"),
    __wbg_set_6ae97e73113c4f0b: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      const ret = arg0.set(arg1, arg2);
      return ret;
    }, "__wbg_set_6ae97e73113c4f0b"),
    __wbg_set_6be42768c690e380: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      arg0[arg1] = arg2;
    }, "__wbg_set_6be42768c690e380"),
    __wbg_set_bea140a88be9b277: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      arg0[arg1 >>> 0] = arg2;
    }, "__wbg_set_bea140a88be9b277"),
    __wbg_set_body_1fb0f1008bfc7df6: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.body = arg1;
    }, "__wbg_set_body_1fb0f1008bfc7df6"),
    __wbg_set_cache_7507c4cc5938ccc7: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.cache = __wbindgen_enum_RequestCache[arg1];
    }, "__wbg_set_cache_7507c4cc5938ccc7"),
    __wbg_set_credentials_e0dcce31ca532b7d: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.credentials = __wbindgen_enum_RequestCredentials[arg1];
    }, "__wbg_set_credentials_e0dcce31ca532b7d"),
    __wbg_set_headers_40ad33dcf016613f: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.headers = arg1;
    }, "__wbg_set_headers_40ad33dcf016613f"),
    __wbg_set_method_dcb32343247ec427: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      arg0.method = getStringFromWasm0(arg1, arg2);
    }, "__wbg_set_method_dcb32343247ec427"),
    __wbg_set_mode_74e772635acb96ec: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.mode = __wbindgen_enum_RequestMode[arg1];
    }, "__wbg_set_mode_74e772635acb96ec"),
    __wbg_set_signal_2dbd377604627f26: /* @__PURE__ */ __name(function(arg0, arg1) {
      arg0.signal = arg1;
    }, "__wbg_set_signal_2dbd377604627f26"),
    __wbg_signal_e5a49a2d9c65b7f6: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.signal;
      return ret;
    }, "__wbg_signal_e5a49a2d9c65b7f6"),
    __wbg_size_8f1c0b1a1fbb3810: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.size;
      return ret;
    }, "__wbg_size_8f1c0b1a1fbb3810"),
    __wbg_slice_afd8274aed4149c0: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0, arg1, arg2) {
        const ret = arg0.slice(arg1, arg2);
        return ret;
      }, arguments);
    }, "__wbg_slice_afd8274aed4149c0"),
    __wbg_stack_3b0d974bbf31e44f: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg1.stack;
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    }, "__wbg_stack_3b0d974bbf31e44f"),
    __wbg_static_accessor_GLOBAL_266715b9d96ba635: /* @__PURE__ */ __name(function() {
      const ret = typeof global === "undefined" ? null : global;
      return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
    }, "__wbg_static_accessor_GLOBAL_266715b9d96ba635"),
    __wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179: /* @__PURE__ */ __name(function() {
      const ret = typeof globalThis === "undefined" ? null : globalThis;
      return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
    }, "__wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179"),
    __wbg_static_accessor_SELF_0b583911f537483a: /* @__PURE__ */ __name(function() {
      const ret = typeof self === "undefined" ? null : self;
      return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
    }, "__wbg_static_accessor_SELF_0b583911f537483a"),
    __wbg_static_accessor_WINDOW_d7f903d1508cbdc4: /* @__PURE__ */ __name(function() {
      const ret = typeof window === "undefined" ? null : window;
      return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
    }, "__wbg_static_accessor_WINDOW_d7f903d1508cbdc4"),
    __wbg_status_ce0a98d3c57125f3: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.status;
      return ret;
    }, "__wbg_status_ce0a98d3c57125f3"),
    __wbg_stringify_52ff602c1cc4fbb6: /* @__PURE__ */ __name(function() {
      return handleError(function(arg0) {
        const ret = JSON.stringify(arg0);
        return ret;
      }, arguments);
    }, "__wbg_stringify_52ff602c1cc4fbb6"),
    __wbg_subarray_002b94d5e13d1411: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
      return ret;
    }, "__wbg_subarray_002b94d5e13d1411"),
    __wbg_then_c949d5a25a4e78f8: /* @__PURE__ */ __name(function(arg0, arg1, arg2) {
      const ret = arg0.then(arg1, arg2);
      return ret;
    }, "__wbg_then_c949d5a25a4e78f8"),
    __wbg_then_e71170d78fcf8954: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg0.then(arg1);
      return ret;
    }, "__wbg_then_e71170d78fcf8954"),
    __wbg_url_8e28edeab4cd6bed: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = arg1.url;
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    }, "__wbg_url_8e28edeab4cd6bed"),
    __wbg_valueOf_6abcff09c8156bb6: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.valueOf();
      return ret;
    }, "__wbg_valueOf_6abcff09c8156bb6"),
    __wbg_value_f3c585ee8f5ba40c: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.value;
      return ret;
    }, "__wbg_value_f3c585ee8f5ba40c"),
    __wbg_versions_276b2795b1c6a219: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0.versions;
      return ret;
    }, "__wbg_versions_276b2795b1c6a219"),
    __wbg_wasmreader_new: /* @__PURE__ */ __name(function(arg0) {
      const ret = WasmReader.__wrap(arg0);
      return ret;
    }, "__wbg_wasmreader_new"),
    __wbindgen_generic_0000000000000001: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = makeMutClosure(arg0, arg1, wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___wasm_bindgen_255200e6d97c625a___JsValue__core_37ee0ce0c4cd57d5___result__Result_____wasm_bindgen_255200e6d97c625a___JsError___true_);
      return ret;
    }, "__wbindgen_generic_0000000000000001"),
    __wbindgen_generic_0000000000000002: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = makeMutClosure(arg0, arg1, wasm_bindgen_255200e6d97c625a___convert__closures_____invoke_______true_);
      return ret;
    }, "__wbindgen_generic_0000000000000002"),
    __wbindgen_generic_0000000000000003: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0;
      return ret;
    }, "__wbindgen_generic_0000000000000003"),
    __wbindgen_generic_0000000000000004: /* @__PURE__ */ __name(function(arg0) {
      const ret = arg0;
      return ret;
    }, "__wbindgen_generic_0000000000000004"),
    __wbindgen_generic_0000000000000005: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = getArrayU8FromWasm0(arg0, arg1);
      return ret;
    }, "__wbindgen_generic_0000000000000005"),
    __wbindgen_generic_0000000000000006: /* @__PURE__ */ __name(function(arg0, arg1) {
      const ret = getStringFromWasm0(arg0, arg1);
      return ret;
    }, "__wbindgen_generic_0000000000000006"),
    __wbindgen_generic_0000000000000007: /* @__PURE__ */ __name(function(arg0) {
      const ret = BigInt.asUintN(64, arg0);
      return ret;
    }, "__wbindgen_generic_0000000000000007"),
    __wbindgen_generic_0000000000000008: /* @__PURE__ */ __name(function(arg0, arg1) {
      var v0 = getArrayU8FromWasm0(arg0, arg1).slice();
      wasm.__wbindgen_free(arg0, arg1 * 1, 1);
      const ret = v0;
      return ret;
    }, "__wbindgen_generic_0000000000000008"),
    __wbindgen_init_externref_table: /* @__PURE__ */ __name(function() {
      const table = wasm.__wbindgen_externrefs;
      const offset = table.grow(4);
      table.set(0, void 0);
      table.set(offset + 0, void 0);
      table.set(offset + 1, null);
      table.set(offset + 2, true);
      table.set(offset + 3, false);
    }, "__wbindgen_init_externref_table")
  };
  return {
    __proto__: null,
    "./c2pa_bg.js": import0
  };
}
__name(__wbg_get_imports, "__wbg_get_imports");
function wasm_bindgen_255200e6d97c625a___convert__closures_____invoke_______true_(arg0, arg1) {
  wasm.wasm_bindgen_255200e6d97c625a___convert__closures_____invoke_______true_(arg0, arg1);
}
__name(wasm_bindgen_255200e6d97c625a___convert__closures_____invoke_______true_, "wasm_bindgen_255200e6d97c625a___convert__closures_____invoke_______true_");
function wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___wasm_bindgen_255200e6d97c625a___JsValue__core_37ee0ce0c4cd57d5___result__Result_____wasm_bindgen_255200e6d97c625a___JsError___true_(arg0, arg1, arg2) {
  const ret = wasm.wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___wasm_bindgen_255200e6d97c625a___JsValue__core_37ee0ce0c4cd57d5___result__Result_____wasm_bindgen_255200e6d97c625a___JsError___true_(arg0, arg1, arg2);
  if (ret[1]) {
    throw takeFromExternrefTable0(ret[0]);
  }
}
__name(wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___wasm_bindgen_255200e6d97c625a___JsValue__core_37ee0ce0c4cd57d5___result__Result_____wasm_bindgen_255200e6d97c625a___JsError___true_, "wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___wasm_bindgen_255200e6d97c625a___JsValue__core_37ee0ce0c4cd57d5___result__Result_____wasm_bindgen_255200e6d97c625a___JsError___true_");
function wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined_______true_(arg0, arg1, arg2, arg3) {
  wasm.wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined_______true_(arg0, arg1, arg2, arg3);
}
__name(wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined_______true_, "wasm_bindgen_255200e6d97c625a___convert__closures_____invoke___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined___js_sys_bd80bcec31efc073___Function_fn_wasm_bindgen_255200e6d97c625a___JsValue_____wasm_bindgen_255200e6d97c625a___sys__Undefined_______true_");
var __wbindgen_enum_RequestCache = ["default", "no-store", "reload", "no-cache", "force-cache", "only-if-cached"];
var __wbindgen_enum_RequestCredentials = ["omit", "same-origin", "include"];
var __wbindgen_enum_RequestMode = ["same-origin", "no-cors", "cors", "navigate"];
var WasmBuilderFinalization = typeof FinalizationRegistry === "undefined" ? { register: /* @__PURE__ */ __name(() => {
}, "register"), unregister: /* @__PURE__ */ __name(() => {
}, "unregister") } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmbuilder_free(ptr, 1));
var WasmReaderFinalization = typeof FinalizationRegistry === "undefined" ? { register: /* @__PURE__ */ __name(() => {
}, "register"), unregister: /* @__PURE__ */ __name(() => {
}, "unregister") } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmreader_free(ptr, 1));
var WasmSignerFinalization = typeof FinalizationRegistry === "undefined" ? { register: /* @__PURE__ */ __name(() => {
}, "register"), unregister: /* @__PURE__ */ __name(() => {
}, "unregister") } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmsigner_free(ptr, 1));
function addToExternrefTable0(obj) {
  const idx = wasm.__externref_table_alloc();
  wasm.__wbindgen_externrefs.set(idx, obj);
  return idx;
}
__name(addToExternrefTable0, "addToExternrefTable0");
var CLOSURE_DTORS = typeof FinalizationRegistry === "undefined" ? { register: /* @__PURE__ */ __name(() => {
}, "register"), unregister: /* @__PURE__ */ __name(() => {
}, "unregister") } : new FinalizationRegistry((state) => wasm.__wbindgen_destroy_closure(state.a, state.b));
function debugString(val) {
  const type = typeof val;
  if (type == "number" || type == "boolean" || val == null) {
    return `${val}`;
  }
  if (type == "string") {
    return `"${val}"`;
  }
  if (type == "symbol") {
    const description = val.description;
    if (description == null) {
      return "Symbol";
    } else {
      return `Symbol(${description})`;
    }
  }
  if (type == "function") {
    const name = val.name;
    if (typeof name == "string" && name.length > 0) {
      return `Function(${name})`;
    } else {
      return "Function";
    }
  }
  if (Array.isArray(val)) {
    const length = val.length;
    let debug = "[";
    if (length > 0) {
      debug += debugString(val[0]);
    }
    for (let i = 1; i < length; i++) {
      debug += ", " + debugString(val[i]);
    }
    debug += "]";
    return debug;
  }
  const builtInMatches = /\[object ([^\]]+)\]/.exec(toString.call(val));
  let className;
  if (builtInMatches && builtInMatches.length > 1) {
    className = builtInMatches[1];
  } else {
    return toString.call(val);
  }
  if (className == "Object") {
    try {
      return "Object(" + JSON.stringify(val) + ")";
    } catch (_) {
      return "Object";
    }
  }
  if (val instanceof Error) {
    return `${val.name}: ${val.message}
${val.stack}`;
  }
  return className;
}
__name(debugString, "debugString");
function getArrayU8FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}
__name(getArrayU8FromWasm0, "getArrayU8FromWasm0");
var cachedDataViewMemory0 = null;
function getDataViewMemory0() {
  if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || cachedDataViewMemory0.buffer.detached === void 0 && cachedDataViewMemory0.buffer !== wasm.memory.buffer) {
    cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
  }
  return cachedDataViewMemory0;
}
__name(getDataViewMemory0, "getDataViewMemory0");
function getStringFromWasm0(ptr, len) {
  return decodeText(ptr >>> 0, len);
}
__name(getStringFromWasm0, "getStringFromWasm0");
var cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
  if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
    cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
  }
  return cachedUint32ArrayMemory0;
}
__name(getUint32ArrayMemory0, "getUint32ArrayMemory0");
var cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}
__name(getUint8ArrayMemory0, "getUint8ArrayMemory0");
function handleError(f, args) {
  try {
    return f.apply(this, args);
  } catch (e) {
    const idx = addToExternrefTable0(e);
    wasm.__wbindgen_exn_store(idx);
  }
}
__name(handleError, "handleError");
function isLikeNone(x) {
  return x === void 0 || x === null;
}
__name(isLikeNone, "isLikeNone");
function makeMutClosure(arg0, arg1, f) {
  const state = { a: arg0, b: arg1, cnt: 1 };
  const real = /* @__PURE__ */ __name((...args) => {
    state.cnt++;
    const a = state.a;
    state.a = 0;
    try {
      return f(a, state.b, ...args);
    } finally {
      state.a = a;
      real._wbg_cb_unref();
    }
  }, "real");
  real._wbg_cb_unref = () => {
    if (--state.cnt === 0) {
      wasm.__wbindgen_destroy_closure(state.a, state.b);
      state.a = 0;
      CLOSURE_DTORS.unregister(state);
    }
  };
  CLOSURE_DTORS.register(real, state, state);
  return real;
}
__name(makeMutClosure, "makeMutClosure");
function passArray32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getUint32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
__name(passArray32ToWasm0, "passArray32ToWasm0");
function passArray8ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 1, 1) >>> 0;
  getUint8ArrayMemory0().set(arg, ptr / 1);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
__name(passArray8ToWasm0, "passArray8ToWasm0");
function passStringToWasm0(arg, malloc, realloc) {
  if (realloc === void 0) {
    const buf = cachedTextEncoder.encode(arg);
    const ptr2 = malloc(buf.length, 1) >>> 0;
    getUint8ArrayMemory0().subarray(ptr2, ptr2 + buf.length).set(buf);
    WASM_VECTOR_LEN = buf.length;
    return ptr2;
  }
  let len = arg.length;
  let ptr = malloc(len, 1) >>> 0;
  const mem = getUint8ArrayMemory0();
  let offset = 0;
  for (; offset < len; offset++) {
    const code = arg.charCodeAt(offset);
    if (code > 127) break;
    mem[ptr + offset] = code;
  }
  if (offset !== len) {
    if (offset !== 0) {
      arg = arg.slice(offset);
    }
    ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
    const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
    const ret = cachedTextEncoder.encodeInto(arg, view);
    offset += ret.written;
    ptr = realloc(ptr, len, offset, 1) >>> 0;
  }
  WASM_VECTOR_LEN = offset;
  return ptr;
}
__name(passStringToWasm0, "passStringToWasm0");
function takeFromExternrefTable0(idx) {
  const value = wasm.__wbindgen_externrefs.get(idx);
  wasm.__externref_table_dealloc(idx);
  return value;
}
__name(takeFromExternrefTable0, "takeFromExternrefTable0");
var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
var MAX_SAFARI_DECODE_BYTES = 2146435072;
var numBytesDecoded = 0;
function decodeText(ptr, len) {
  numBytesDecoded += len;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
    cachedTextDecoder.decode();
    numBytesDecoded = len;
  }
  return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
__name(decodeText, "decodeText");
var cachedTextEncoder = new TextEncoder();
if (!("encodeInto" in cachedTextEncoder)) {
  cachedTextEncoder.encodeInto = function(arg, view) {
    const buf = cachedTextEncoder.encode(arg);
    view.set(buf);
    return {
      read: arg.length,
      written: buf.length
    };
  };
}
var WASM_VECTOR_LEN = 0;
var wasmModule;
var wasmInstance;
var wasm;
function __wbg_finalize_init(instance, module2) {
  wasmInstance = instance;
  wasm = instance.exports;
  wasmModule = module2;
  cachedDataViewMemory0 = null;
  cachedUint32ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
  return wasm;
}
__name(__wbg_finalize_init, "__wbg_finalize_init");
function initSync(module2) {
  if (wasm !== void 0) return wasm;
  if (module2 !== void 0) {
    if (Object.getPrototypeOf(module2) === Object.prototype) {
      ({ module: module2 } = module2);
    } else {
      console.warn("using deprecated parameters for `initSync()`; pass a single object instead");
    }
  }
  const imports = __wbg_get_imports();
  if (!(module2 instanceof WebAssembly.Module)) {
    module2 = new WebAssembly.Module(module2);
  }
  const instance = new WebAssembly.Instance(module2, imports);
  return __wbg_finalize_init(instance, module2);
}
__name(initSync, "initSync");

// worker.mjs
import c2paWasm from "./d40070e533aa5bc7d90d6e3449b0e6125f52a61b-c2pa.wasm";
var MAX_BYTES = 8 * 1024 * 1024;
var UA = "Telegraph-S2-zkasuran-media-record/2.0 (public media provenance verification)";
var SETTINGS = `[verify]
verify_after_reading = true
verify_trust = true
remote_manifest_fetch = false
ocsp_fetch = false
`;
var VERDICTS = ["Authentic", "Likely authentic", "Manipulated", "Likely manipulated", "Synthetic", "Inconclusive"];
var initialized = false;
var recordCache = /* @__PURE__ */ new Map();
var recordCacheBytes = 0;
function json(value, status = 200) {
  return Response.json(value, { status, headers: {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
function plain(value, max = 1800) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, n) => {
    const code = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : parseInt(n, 10);
    return code <= 1114111 ? String.fromCodePoint(code) : "";
  }).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\s+/g, " ").trim().slice(0, max);
}
__name(plain, "plain");
function mediaURL(value) {
  if (typeof value !== "string" || value.length > 2048) throw new Error("media_url must be an HTTPS URL of at most 2048 characters.");
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || u.port && u.port !== "443") throw new Error("Use HTTPS without credentials or a nonstandard port.");
  const hosts = /* @__PURE__ */ new Set(["upload.wikimedia.org", "images-assets.nasa.gov", "spec.c2pa.org"]);
  const github = u.hostname === "raw.githubusercontent.com" && /^\/(?:c2pa-org\/public-testfiles|contentauth\/c2pa-rs)\//.test(u.pathname);
  if (!hosts.has(u.hostname) && !github) throw new Error("Supported: Wikimedia uploads, NASA image assets, official C2PA test files, and contentauth/c2pa-rs samples.");
  u.hash = "";
  return u;
}
__name(mediaURL, "mediaURL");
async function boundedFetch(url, maxBytes, deadline, redirects = 0) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const budget = Math.min(6500, deadline - Date.now());
    if (budget <= 0) throw new Error("Request fetch deadline exceeded.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), budget);
    try {
      const response = await fetch(url, { signal: controller.signal, redirect: "manual", headers: { "User-Agent": UA } });
      if ([301, 302, 303, 307, 308].includes(response.status) && redirects) {
        const next = new URL(response.headers.get("location"), url);
        const initial = new URL(url);
        await response.body?.cancel();
        const migration = initial.hostname === "photojournal.jpl.nasa.gov" && next.hostname === "science.nasa.gov" && next.pathname.startsWith("/photojournal/");
        const trailingSlash = initial.hostname === "science.nasa.gov" && next.hostname === initial.hostname && next.pathname === initial.pathname + "/" && next.search === initial.search;
        if (!migration && !trailingSlash || next.protocol !== "https:" || next.username || next.password || next.port) throw new Error("Unsupported metadata redirect.");
        return await boundedFetch(next.href, maxBytes, deadline, redirects - 1);
      }
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await response.body?.cancel();
        const header = response.headers.get("retry-after");
        const delay = header && /^\d+$/.test(header) ? Number(header) * 1e3 : header ? Date.parse(header) - Date.now() : 750;
        if (!Number.isFinite(delay) || delay > 1e3 || deadline - Date.now() < Math.max(delay, 750) + 1e3) throw new Error(`Upstream ${response.status}; retry deferred.`);
        await new Promise((resolve) => setTimeout(resolve, Math.max(delay, 750)));
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Upstream HTTP ${response.status}.`);
      }
      if (Number(response.headers.get("content-length")) > maxBytes) {
        await response.body?.cancel();
        throw new Error("Media or metadata exceeds size limit.");
      }
      const reader = response.body.getReader(), chunks = [];
      let size = 0;
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxBytes) {
          await reader.cancel();
          throw new Error("Stream exceeds size limit.");
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      return { bytes, headers: response.headers, fetched_at: (/* @__PURE__ */ new Date()).toISOString(), final_url: url };
    } finally {
      clearTimeout(timer);
    }
  }
}
__name(boundedFetch, "boundedFetch");
async function record(url, deadline, ctx, html = false) {
  const memory = recordCache.get(url);
  if (memory && memory.expires > Date.now()) return { ...memory.result, cache_status: "hit_isolate" };
  const key = new Request(ctx.cacheOrigin + "/_source-record/v4?" + new URLSearchParams({ url }));
  const cached = await caches.default.match(key);
  if (cached) return { ...await cached.json(), cache_status: "hit_edge" };
  const fetched = await boundedFetch(url, 1024 * 1024, deadline, html ? 2 : 0);
  const text = new TextDecoder().decode(fetched.bytes);
  const result = { data: html ? text : JSON.parse(text), source: fetched.final_url, fetched_at: fetched.fetched_at };
  recordCacheBytes -= recordCache.get(url)?.bytes ?? 0;
  recordCache.delete(url);
  recordCache.set(url, { result, expires: Date.now() + 3e5, bytes: fetched.bytes.length });
  recordCacheBytes += fetched.bytes.length;
  while (recordCache.size > 16 || recordCacheBytes > 2 * 1024 * 1024) {
    const oldest = recordCache.keys().next().value;
    recordCacheBytes -= recordCache.get(oldest).bytes;
    recordCache.delete(oldest);
  }
  ctx.waitUntil(caches.default.put(key, Response.json(result, { headers: { "Cache-Control": "public, max-age=300" } })));
  return { ...result, cache_status: "miss" };
}
__name(record, "record");
var hex = /* @__PURE__ */ __name((bytes) => Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join(""), "hex");
function formatOf(bytes) {
  const ascii = /* @__PURE__ */ __name((a, b) => String.fromCharCode(...bytes.slice(a, b)), "ascii");
  if (bytes.length >= 3 && hex(bytes.slice(0, 3)) === "ffd8ff") return "image/jpeg";
  if (bytes.length >= 8 && hex(bytes.slice(0, 8)) === "89504e470d0a1a0a") return "image/png";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(ascii(0, 6))) return "image/gif";
  if (bytes.length >= 16 && ascii(4, 8) === "ftyp" && ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash"].includes(ascii(8, 12))) return "video/mp4";
  return null;
}
__name(formatOf, "formatOf");
function sameResource(a, b, commons = false) {
  try {
    const x = new URL(a), y = new URL(b);
    if (commons) for (const key of ["utm_source", "utm_campaign", "utm_content"]) {
      x.searchParams.delete(key);
      y.searchParams.delete(key);
    }
    return x.origin === y.origin && decodeURIComponent(x.pathname) === decodeURIComponent(y.pathname) && x.search === y.search;
  } catch {
    return false;
  }
}
__name(sameResource, "sameResource");
function disclosure(caption) {
  const text = plain(caption, 1e4);
  if (/^(?:this |an? )?artist(?:['’]s)? (?:concept|rendering|illustration)\b/i.test(text)) return "artist_concept";
  if (/(?:^|[.!?]\s+)(?:this (?:image|picture|view) is (?:an? )?(?:false.color )?composite|this is (?:an? )?composite|this composite image|these composite images)\b/i.test(text)) return "composite";
  return null;
}
__name(disclosure, "disclosure");
function photojournalCaption(html, id) {
  for (const match of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      continue;
    }
    const nodes = Array.isArray(data) ? data : data["@graph"] ?? [data];
    for (const node of nodes) {
      const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
      const uri = node.url ?? node.contentUrl ?? node["@id"] ?? "";
      if (types.includes("ImageObject") && typeof uri === "string" && uri.toUpperCase().includes("/" + id.toUpperCase() + ".")) {
        return { caption: plain(node.caption, 1800), image: uri };
      }
    }
  }
  return null;
}
__name(photojournalCaption, "photojournalCaption");
async function originEvidence(u, sha1, size, deadline, ctx) {
  if (u.hostname === "upload.wikimedia.org") {
    const original = /^\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)$/.exec(u.pathname);
    if (!original) return { type: "source_record", status: "unsupported_rendition", scope: "Only original Commons files have their catalog digest checked." };
    const url2 = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "url|sha1|size|timestamp|extmetadata", titles: "File:" + decodeURIComponent(original[1]), iiextmetadatalanguage: "en", iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl|UsageTerms" });
    const found2 = await record(url2, deadline, ctx);
    if (found2.data.error) throw new Error("Commons source lookup failed.");
    const page = found2.data.query?.pages?.find((p) => p.imageinfo?.length), info = page?.imageinfo?.[0];
    if (!info || !sameResource(info.url, u.href, true)) return { type: "source_record", status: "not_found", source: url2 };
    const meta = info.extmetadata ?? {};
    return {
      type: "source_record",
      provider: "Wikimedia Commons",
      status: info.sha1 === sha1 && info.size === size ? "exact_byte_match" : "hash_mismatch",
      source: url2,
      catalog_url: info.url,
      record_fetched_at: found2.fetched_at,
      metadata_cache: found2.cache_status,
      title: page.title,
      description_url: info.descriptionurl,
      expected_sha1: info.sha1,
      expected_size: info.size,
      uploaded_at: info.timestamp,
      credit: plain(meta.Artist?.value),
      source_credit: plain(meta.Credit?.value),
      license: plain(meta.LicenseShortName?.value),
      license_url: plain(meta.LicenseUrl?.value),
      metadata_license: "Structured file facts: CC0 1.0; quoted credit text: CC BY-SA 4.0.",
      metadata_license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
      metadata_attribution: `Wikimedia Commons contributors, ${page.title}, ${info.descriptionurl}; HTML removed and text shortened.`,
      scope: "Catalog digest and size establish source-file identity, not whether the scene is authentic."
    };
  }
  if (u.hostname !== "images-assets.nasa.gov") return null;
  const match = /^\/image\/([^/]+)\//.exec(u.pathname);
  if (!match) return { type: "source_record", provider: "NASA", status: "unsupported_asset_path" };
  const id = decodeURIComponent(match[1]);
  const url = "https://images-api.nasa.gov/search?" + new URLSearchParams({ nasa_id: id, media_type: "image", page_size: "5" });
  const found = await record(url, deadline, ctx);
  const item = found.data.collection?.items?.find((i) => i.data?.[0]?.nasa_id === id);
  if (!item) return { type: "source_record", provider: "NASA", status: "not_found", source: url };
  const entry = item.data[0], matched = (item.links ?? []).some((l) => sameResource(l.href, u.href));
  const declared = disclosure(entry.description);
  const result = {
    type: "source_record",
    provider: "NASA Image and Video Library",
    source: url,
    record_fetched_at: found.fetched_at,
    metadata_cache: found.cache_status,
    status: matched ? "catalog_url_match" : "catalog_item_only",
    source_url_matches: matched,
    nasa_id: id,
    title: plain(entry.title),
    description: plain(entry.description),
    date_created: entry.date_created,
    credit: plain(entry.secondary_creator ?? entry.photographer ?? entry.center),
    publisher_disclosure: declared,
    corroboration: null,
    usage_policy: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    scope: "The catalog lists the URL but exposes no byte digest; production disclosures do not establish deception or AI generation."
  };
  if (matched && declared && /^PIA\d{5}$/.test(id)) {
    try {
      const page = await record(`https://photojournal.jpl.nasa.gov/catalog/${id}`, deadline, ctx, true);
      const parsed = photojournalCaption(page.data, id);
      result.corroboration = {
        source: page.source,
        record_fetched_at: page.fetched_at,
        metadata_cache: page.cache_status,
        ...parsed,
        status: parsed && disclosure(parsed.caption) === declared ? "agrees" : "not_established",
        independence: "Separate NASA Science/Photojournal record; same NASA institutional origin, not an independent forensic investigation."
      };
    } catch (error) {
      result.corroboration = { status: "unavailable", diagnostic: plain(error.message, 150) };
    }
  }
  return result;
}
__name(originEvidence, "originEvidence");
function boundedStatuses(group, limit = 12) {
  if (!group) return null;
  return Object.fromEntries(["success", "informational", "failure"].map((kind) => [
    kind,
    (group[kind] ?? []).slice(0, limit).map((s) => ({ code: plain(s.code, 120), url: plain(s.url, 200), explanation: plain(s.explanation, 180) }))
  ]));
}
__name(boundedStatuses, "boundedStatuses");
async function c2paEvidence(bytes, format) {
  if (!initialized) {
    initSync({ module: c2paWasm });
    initialized = true;
  }
  let reader;
  try {
    reader = await WasmReader.fromBytes(format, bytes, SETTINGS);
    const store = JSON.parse(reader.json()), label = store.active_manifest, active = store.manifests?.[label];
    const results = store.validation_results, statuses = results?.activeManifest ?? results?.active_manifest;
    const failures = statuses?.failure ?? [], successes = statuses?.success ?? [];
    const mismatch = failures.some((s) => ["assertion.dataHash.mismatch", "assertion.bmffHash.mismatch", "assertion.boxesHash.mismatch"].includes(s.code));
    const signature = successes.some((s) => s.code === "claimSignature.validated");
    const assertion = successes.some((s) => s.code === "assertion.hashedURI.match" && /\/c2pa\.hash\.(?:data|bmff|boxes)(?:[/.]|$)/.test(s.url ?? ""));
    return {
      type: "c2pa",
      status: "embedded_manifest_read",
      active_manifest: plain(label, 256),
      manifest_count: Object.keys(store.manifests ?? {}).length,
      claim_generator: plain(active?.claim_generator, 300),
      validation_state: store.validation_state ?? null,
      active_manifest_validation: boundedStatuses(statuses),
      legacy_validation: (store.validation_status ?? []).slice(0, 12).map((s) => ({ code: plain(s.code, 120), url: plain(s.url, 200) })),
      ingredient_validation: (results?.ingredientDeltas ?? results?.ingredient_deltas ?? []).slice(0, 4).map((s) => ({
        ingredientAssertionURI: plain(s.ingredientAssertionURI ?? s.ingredient_assertion_uri, 200),
        validationDeltas: boundedStatuses(s.validationDeltas ?? s.validation_deltas, 3)
      })),
      actions: (active?.assertions ?? []).filter((a) => /^c2pa\.actions(?:\.|$)/.test(a.label)).flatMap((a) => a.data?.actions ?? []).slice(0, 12).map((a) => ({ action: plain(a.action, 120), digital_source_type: a.digitalSourceType ? plain(a.digitalSourceType, 256) : null })),
      active_binding_mismatch: mismatch,
      signature_validated: signature,
      binding_assertion_hash_validated: assertion,
      signed_binding_mismatch: signature && assertion && mismatch,
      signer_trust: "No signer trust anchors supplied; signer declarations are not treated as established identity or scene truth.",
      scope: "Active signed-byte integrity is distinct from scene authenticity; ingredient-only failures do not label this asset manipulated."
    };
  } catch (error) {
    const diagnostic = plain(error?.message ?? error, 450);
    return {
      type: "c2pa",
      status: /(?:JumbfNotFound|ManifestNotFound|NoClaim|no (?:claim|manifest)|JUMBF.*not found|provenance.*not found|could not find.*(?:manifest|JUMBF))/i.test(diagnostic) ? "no_embedded_manifest" : "verification_unavailable",
      diagnostic,
      active_binding_mismatch: false,
      signed_binding_mismatch: false,
      signature_validated: false,
      scope: "Absent or unreadable provenance does not prove that the media is fake."
    };
  } finally {
    reader?.free();
  }
}
__name(c2paEvidence, "c2paEvidence");
function decision(c2pa, origin) {
  if (c2pa.signed_binding_mismatch) return { verdict: "Manipulated", scope: "signed_byte_integrity", explanation: "The active C2PA asset hash differs from its verified signed binding" };
  if (origin?.status === "catalog_url_match" && origin.source_url_matches && origin.corroboration?.status === "agrees") {
    if (origin.publisher_disclosure === "artist_concept") return { verdict: "Synthetic", scope: "publisher_disclosed_illustration", explanation: "NASA catalog and the matching Photojournal caption identify this media as an artist concept, rather than a camera photograph" };
    if (origin.publisher_disclosure === "composite") return { verdict: "Manipulated", scope: "publisher_disclosed_composite", explanation: "NASA catalog and the matching Photojournal caption disclose a composite assembled from multiple observations; this does not imply deception" };
  }
  return { verdict: "Inconclusive", scope: "scene_authenticity", explanation: "The available provenance does not establish real-world scene authenticity" };
}
__name(decision, "decision");
async function analyze(u, ctx) {
  const deadline = Date.now() + 12e3;
  const fetched = await boundedFetch(u.href, MAX_BYTES, deadline), format = formatOf(fetched.bytes);
  if (!format) return json({ error: "Use JPEG, PNG, WebP, GIF or supported MP4 media bytes.", code: "unsupported_media" }, 422);
  const sha256 = hex(await crypto.subtle.digest("SHA-256", fetched.bytes)), sha1 = hex(await crypto.subtle.digest("SHA-1", fetched.bytes));
  const file = { type: "fetched_asset", url: u.href, media_type: format, bytes: fetched.bytes.length, sha256, sha1, fetched_at: fetched.fetched_at };
  const c2pa = await c2paEvidence(fetched.bytes, format);
  let origin;
  try {
    origin = await originEvidence(u, sha1, file.bytes, deadline, ctx);
  } catch (error) {
    origin = { type: "source_record", status: "lookup_unavailable", diagnostic: plain(error.message, 200) };
  }
  const result = decision(c2pa, origin);
  return json({
    verdict: result.verdict,
    summary: `${result.explanation}; verdict scope: ${result.scope.replaceAll("_", " ")}.`,
    verdict_scope: result.scope,
    confidence: 0,
    source: u.href,
    as_of: fetched.fetched_at,
    evidence: [file, c2pa, ...origin ? [origin] : []],
    confidence_basis: "No calibrated authenticity probability is supplied; 0 records that limitation, not a measured probability of the stated production disclosure."
  });
}
__name(analyze, "analyze");
var worker_default = {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: "Use GET.", code: "method_not_allowed" }, 405);
    if (u.pathname === "/" || u.pathname === "/health") return json({ status: "ok", miner: "zk-media-record", intent: "MEDIA_AUTHENTICITY_CHECK_GENERAL", max_bytes: MAX_BYTES, c2pa_sdk: "0.14.0", verdicts: VERDICTS });
    if (!["/authenticity", "/authenticity/{media_url}", "/authenticity/%7Bmedia_url%7D"].includes(u.pathname)) return json({ error: "Not found.", code: "not_found" }, 404);
    const value = u.searchParams.get("media_url");
    if (!value || /^(?:\{media_url\}|<media_url>|\{\{media_url\}\})$/.test(value)) return json({ status: "ready", required_param: "media_url", message: "Supply a supported direct HTTPS media URL; this readiness response is not a classification." });
    let media;
    try {
      media = mediaURL(value);
    } catch (error) {
      return json({ error: plain(error.message, 350), code: "invalid_media_url" }, 400);
    }
    const context = { cacheOrigin: u.origin, waitUntil: /* @__PURE__ */ __name((promise) => ctx.waitUntil(promise), "waitUntil") };
    try {
      return await analyze(media, context);
    } catch (error) {
      return json({ error: plain(error.message, 350), code: "media_fetch_failed" }, 502);
    }
  }
};
export {
  decision,
  worker_default as default,
  disclosure,
  photojournalCaption
};
//# sourceMappingURL=worker.js.map
