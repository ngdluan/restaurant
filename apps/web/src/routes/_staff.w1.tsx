import { createFileRoute } from "@tanstack/react-router";
import { ServiceScreen } from "../components/waiter/ServiceScreen.tsx";

export const Route = createFileRoute("/_staff/w1")({ component: ServiceScreen });
