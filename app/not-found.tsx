import { ErrorScreen } from "@/components/error-screen";
export default function NotFound() {
  return <ErrorScreen code="404 · Page not found" title="This node isn’t in the graph." message="The page moved, or the link was mistyped. Your next idea is still out there." />;
}
