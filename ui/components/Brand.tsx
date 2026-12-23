import { Tree } from "@/components/Tree";

/** Mark and name of the product. */
export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 font-heading text-xl font-semibold tracking-tight">
      <Tree className="size-8" />
      Dreva
    </span>
  );
}
