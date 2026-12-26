import { ErrorState } from '@/components/feedback/ErrorState';
import { PageContainer, PageHeader } from '@/components/layout';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { ProfileCard } from '@/features/account/components/ProfileCard';
import { useProfileQuery } from '@/features/account/hooks/useAccount';
import { getSafeErrorMessage } from '@/utils/error.utils';

export function AccountPage() {
  const profileQuery = useProfileQuery();

  return (
    <PageContainer maxWidth="lg">
      <PageHeader title="Account" subtitle="Your profile." />

      {profileQuery.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : profileQuery.isError ? (
        <ErrorState
          title="Could not load your profile"
          description={getSafeErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <ProfileCard user={profileQuery.data} />
      )}
    </PageContainer>
  );
}
