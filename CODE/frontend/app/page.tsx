import Image from "next/image";

export default function Home() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden">
      <Image
        src="/raul.jpg"
        alt="Fondo de pantalla"
        fill
        priority
        className="object-cover -z-10"
      />

      {/* Aquí dentro iréis añadiendo vuestros componentes (login, barra lateral, calendario...) */}
    </main>
  );
}