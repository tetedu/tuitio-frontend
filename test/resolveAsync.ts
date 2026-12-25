import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

// Resolves async Server Components into plain elements so a page can be
// rendered in tests without starting Next.js or a browser.
export async function resolveAsync(
  node: ReactNode,
): Promise<{ node: ReactNode; changed: boolean }> {
  if (Array.isArray(node)) {
    let changed = false;
    const children: ReactNode[] = [];
    for (const child of node) {
      const resolved = await resolveAsync(child);
      children.push(resolved.node);
      changed ||= resolved.changed;
    }
    return { node: changed ? children : node, changed };
  }
  if (!isValidElement(node)) return { node, changed: false };

  const type = node.type as unknown;
  if (
    typeof type === "function" &&
    (type as { constructor?: { name?: string } }).constructor?.name === "AsyncFunction"
  ) {
    const result = await (type as (props: unknown) => Promise<ReactNode>)(node.props);
    const resolved = await resolveAsync(result);
    return { node: resolved.node, changed: true };
  }

  const props = node.props as { children?: ReactNode };
  if (props.children === undefined) return { node, changed: false };
  const child = await resolveAsync(props.children);
  if (!child.changed) return { node, changed: false };
  return {
    node: cloneElement(node as ReactElement<{ children?: ReactNode }>, undefined, child.node),
    changed: true,
  };
}
