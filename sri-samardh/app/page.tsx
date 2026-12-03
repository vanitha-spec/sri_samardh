import { catalog } from "@/data/catalog";

export default function Home() {
  const categories = [...new Set(catalog.map(i => i.category))];

  return (
    <main className="max-w-3xl mx-auto p-6">
      <header className="text-center py-10">
        <h1 className="text-4xl font-bold text-amber-800">Sri Samardh</h1>
        <p className="text-gray-600 mt-2">Tea Shop · Bakery · Confectionery</p>
        <p className="mt-4 text-lg">☕ Try our signature <b>Jaggery Tea</b></p>
      </header>

      {categories.map(cat => (
        <section key={cat} className="mb-8">
          <h2 className="text-2xl font-semibold border-b-2 border-amber-600 pb-1 mb-3">
            {cat}
          </h2>
          <ul className="space-y-2">
            {catalog.filter(i => i.category === cat).map(i => (
              <li key={i.name} className="flex justify-between bg-amber-50 rounded-lg p-3">
                <span>{i.name}{i.notes && <em className="text-gray-500"> – {i.notes}</em>}</span>
                <span className="font-medium">{i.price ? `₹${i.price}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <footer className="text-center text-gray-500 py-8 text-sm">
        📍 Bhagya Nagar,Jaya Nagar, Hyderabad 500072· Open daily · Call: Welcom to the store.
      </footer>
    </main>
  );
}