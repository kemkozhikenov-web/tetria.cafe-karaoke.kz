import { useState } from "react";
import { createRoot } from "react-dom/client";
import AIPrompt from "@/components/kokonutui/ai-prompt";
import SlideToConfirm from "@/components/kokonutui/slide-to-confirm";
import "./style.css";

function App() {
  const [messages, setMessages] = useState<{ text: string; model: string }[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <main className="mx-auto max-w-3xl px-5 py-16 text-foreground">
      <a href="/" className="text-sm underline underline-offset-4">Вернуться в Tétria</a>
      <h1 className="mt-10 font-serif text-5xl">Kokonut UI</h1>
      <p className="mt-4 text-muted-foreground">
        Демонстрация компонентов. Сообщения остаются в браузере.
        Выбор модели показывает интерфейс. Платёж — тестовый.
      </p>
      <section aria-labelledby="chat-title" className="mt-12">
        <h2 id="chat-title" className="mb-5 text-2xl font-serif">Чат с выбором модели</h2>
        <div role="log" aria-label="Отправленные сообщения" className="mb-5 space-y-3">
          {messages.map((message, index) => (
            <div key={index} className="rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">{message.model} · демо</p>
              <p className="mt-2 whitespace-pre-wrap break-words">{message.text}</p>
            </div>
          ))}
        </div>
        <AIPrompt
          headerText=""
          placeholder="Введите сообщение…"
          models={[
            { name: "GPT", description: "Демонстрационный выбор" },
            { name: "Claude", description: "Демонстрационный выбор" },
            { name: "Gemini", description: "Демонстрационный выбор" },
          ]}
          defaultModel="GPT"
          commands={[]}
          onSubmit={(text, model) => setMessages(previous => [...previous, { text, model }])}
        />
      </section>
      <section aria-labelledby="payment-title" className="mt-12 rounded-2xl border border-border bg-background p-6">
        <h2 id="payment-title" className="text-2xl font-serif">Slide-to-pay</h2>
        <p className="my-4 text-sm text-muted-foreground">Тестовое подтверждение жестом или клавиатурой.</p>
        <SlideToConfirm
          label="Сдвиньте для тестовой оплаты"
          confirmingLabel="Подтверждаем"
          doneLabel="Демо подтверждено"
          onConfirm={() => setConfirmed(true)}
        />
        <p role="status" className="mt-4 text-sm">{confirmed ? "Тест завершён. Деньги не списывались." : ""}</p>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
