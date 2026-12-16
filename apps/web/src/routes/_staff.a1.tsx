import { createFileRoute } from "@tanstack/react-router";
import { AccountsScreen } from "../components/accounts-screen.tsx";

export const Route = createFileRoute("/_staff/a1")({ component: () => <AccountsScreen /> });
