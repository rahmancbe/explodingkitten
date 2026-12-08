import type { Metadata } from 'next';
export const metadata: Metadata = {title:'Exploding Kitten Club — Tabletop Preview',description:'Create a private room and play the 120-card Party Pack with 2–10 friends online.'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}
