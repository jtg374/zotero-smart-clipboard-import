import { assert } from "chai";
import { config } from "../package.json";

describe("reader context menu", function () {
  it("registers a createViewContextMenu listener for this plugin", function () {
    // Zotero.Reader keeps registered plugin listeners in _registeredListeners.
    const listeners =
      ((Zotero.Reader as any)._registeredListeners as Array<{
        type: string;
        pluginID?: string;
        handler: unknown;
      }>) || [];
    const ours = listeners.filter(
      (l) =>
        l.type === "createViewContextMenu" && l.pluginID === config.addonID,
    );
    assert.isAtLeast(
      ours.length,
      1,
      "expected a createViewContextMenu listener",
    );
    assert.isFunction(ours[0].handler);
  });

  it("handler never throws even on malformed events (menu must not break)", function () {
    const listeners =
      ((Zotero.Reader as any)._registeredListeners as Array<{
        type: string;
        pluginID?: string;
        handler: (event: any) => void;
      }>) || [];
    const ours = listeners.find(
      (l) =>
        l.type === "createViewContextMenu" && l.pluginID === config.addonID,
    );
    assert.isDefined(ours);
    // Zotero dispatches these WITHOUT try/catch; the handler must be safe.
    assert.doesNotThrow(() => ours!.handler(undefined));
    assert.doesNotThrow(() => ours!.handler(null));
    assert.doesNotThrow(() => ours!.handler({}));
    assert.doesNotThrow(() => ours!.handler({ reader: {}, append: () => {} }));
  });
});
