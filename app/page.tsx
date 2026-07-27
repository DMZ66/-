import type { Metadata } from "next";
import Game from "./Game";

export const metadata: Metadata = {
  title: "国民女友消消乐",
  description: "拖动可爱头像，连成三个或更多，完成今日心动挑战！",
};

export default function Home() {
  return <Game />;
}
