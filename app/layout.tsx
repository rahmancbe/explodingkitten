import type { Metadata } from 'next';
export const metadata: Metadata = {title:'Exploding Kittens — Game Night',description:'Create a private room and play Exploding Kittens with 2–5 friends online.'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}
