import CanvasEditor from "./editor";

export default async function CanvasPage({searchParams}: {searchParams: Promise<{case?: string}>}) {
  const value = (await searchParams).case;
  const number = Number(value);
  return <CanvasEditor initialCase={Number.isInteger(number) && number >= 1 && number <= 10 ? number : 6}/>;
}
