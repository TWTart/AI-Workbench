import type { Metadata } from 'next';
import { CreatorCenter } from '@/features/creator-center/creator-center';
export const metadata:Metadata={title:'创作中心 | AI 工作台',description:'人工真实样本驱动的角色趋势与创作策划'};
export default function CreatorPage(){return <CreatorCenter/>;}
