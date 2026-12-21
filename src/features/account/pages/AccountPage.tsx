import { ErrorState } from '@/components/feedback/ErrorState';
import { PageContainer, PageHeader } from '@/components/layout';
import { Skeleton } from '@/components/ui/OverlayAndDisplay';
import { ChangePasswordCard } from '@/features/account/components/ChangePasswordCard';
import { ProfileCard } from '@/features/account/components/ProfileCard';
import { useProfileQuery } from '@/features/account/hooks/useAccount';
import { getSafeErrorMessage } from '@/utils/error.utils';

export function AccountPage() {
  const profileQuery = useProfileQuery();

  return (
    <PageContainer maxWidth="lg">
      <PageHeader title="Account" subtitle="Your profile and sign-in settings." />

      {profileQuery.isPending ? (
        <Skeleton paragraph={{ rows: 6 }} />
      ) : profileQuery.isError ? (
        <ErrorState
          title="Could not load your profile"
          description={getSafeErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <ProfileCard user={profileQuery.data} />
          <ChangePasswordCard email={profileQuery.data.email} />
        </div>
      )}
    </PageContainer>
  );
}
