import { redirect } from 'next/navigation';

export default function RemovedSectionPage(): never {
  redirect('/features');
}
