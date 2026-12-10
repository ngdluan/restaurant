// U8 (US9.3, BR36.5): the "Fill with AI" button next to the dish name. On only when the name is not empty.
import { Button } from "@app/ui";

export function FillWithAiButton({
  disabled,
  loading,
  onClick,
}: {
  disabled: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading}
      data-testid="m5-fill-ai"
    >
      {loading ? "Filling..." : "Fill with AI"}
    </Button>
  );
}
