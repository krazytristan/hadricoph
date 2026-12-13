import { ProductGridSkeleton } from '@/components/ui/page-skeletons';

export default function StorefrontLoading() {
  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-28 pb-20">
      <ProductGridSkeleton count={8} />
    </div>
  );
}
