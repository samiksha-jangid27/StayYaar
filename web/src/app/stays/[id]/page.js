import StayDetail from './stay-detail';
export const metadata = { title: 'A closer look' };
export default async function Page({ params }) {
  const { id } = await params;
  return <StayDetail key={id} id={id} />;
}
