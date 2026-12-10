import { createFileRoute } from "@tanstack/react-router";
import { DishFormScreen } from "../components/dish-form-screen.tsx";

export const Route = createFileRoute("/_staff/m5")({ component: () => <DishFormScreen /> });
