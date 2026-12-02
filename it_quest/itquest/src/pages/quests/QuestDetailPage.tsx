import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useQuestProgressEngine, markQuestAccepted } from '@/hooks/useQuestProgressEngine';
import { startQuest as startQuestApi } from '@/services/api';
import QuestDetailPanel from './components/QuestDetail';
import AcceptModal from './components/AcceptModal';
import CompletionModal from './components/CompletionModal';

export default function QuestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  // ─── KUNIN ANG DATA MULA SA LIVE DATABASE / ENGINE ───
  const { allQuests, allQuestsProgress, questStatusMap, refresh } = useQuestProgressEngine();

  const [facultyQuest, setFacultyQuest] = useState<any>(null);
  const [loadingFaculty, setLoadingFaculty] = useState<boolean>(false);

  // 1. Hanapin muna sa regular quests
  const regularQuest = useMemo(
    () => allQuests.find((q: any) => q.id === id) || null,
    [allQuests, id]
  );

  // 2. Kung wala sa regular quests (hal. faculty-quest-*), i-fetch mula sa MySQL backend
  useEffect(() => {
    if (regularQuest || !id) return;

    const fetchFacultyQuest = async () => {
      try {
        setLoadingFaculty(true);
        const res = await fetch('http://localhost:5000/api/faculty/quests');
        if (res.ok) {
          const data = await res.json();
          const found = data.find((q: any) => q.id === id);

          if (found) {
            // I-normalize ang faculty quest & objectives para tugma sa QuestDetailPanel
            const normalizedObjectives = (found.objectives || []).map((obj: any) => {
              const objType = obj.objectiveType || obj.type || 'lesson';
              const targetId = obj.targetId || obj.contentId || obj.content_id || '';
              const redirectRoute =
                obj.redirectRoute ||
                (objType === 'quiz'
                  ? `/quiz-battle?quizId=${targetId}`
                  : `/lessons?lessonId=${targetId}`);
              const redirectLabel =
                obj.redirectLabel || (objType === 'quiz' ? 'Take Quiz' : 'Read Lesson');

              return {
                ...obj,
                id: obj.id,
                objectiveType: objType,
                type: objType,
                targetId,
                description: obj.description || obj.title || 'Complete objective',
                redirectRoute,
                redirectLabel,
              };
            });

            setFacultyQuest({
              ...found,
              type: 'faculty',
              storyText: found.storyText || found.subtitle || found.description || '',
              objectives: normalizedObjectives,
            });
          }
        }
      } catch (err) {
        console.error('Error fetching faculty quest detail:', err);
      } finally {
        setLoadingFaculty(false);
      }
    };

    fetchFacultyQuest();
  }, [id, regularQuest]);

  const quest = regularQuest || facultyQuest;

  const [acceptQuest, setAcceptQuest] = useState<any>(null);
  const [completeQuest, setCompleteQuest] = useState<any>(null);

  const status = quest ? questStatusMap[quest.id] || 'not_started' : 'not_started';

  const questInfo = quest
    ? allQuestsProgress[quest.id] || {
        quest: {
          ...quest,
          difficulty: String(quest.difficulty || 1),
        },
        status: 'not_started' as const,
        objectiveProgress: (quest.objectives || []).map((o: any) => ({
          objectiveId: o.id || o.objectiveId,
          isCompleted: false,
          progressPercent: 0,
          progressDetail: 'Not started',
        })),
        completedCount: 0,
        totalCount: (quest.objectives || []).length,
        progressPercent: 0,
        allCompleted: false,
        nextObjective: (quest.objectives || [])[0] || null,
      }
    : null;

  // ─── HANDLER FOR STARTING / ACCEPTING QUEST ───
  const handleAccept = async (q: any) => {
    if (!q || !q.id) return;

    try {
      const currentXP = user?.total_xp || user?.xp || 0;
      markQuestAccepted(q.id, currentXP);
      await startQuestApi(q.id);
    } catch (error) {
      console.error('Failed to start quest via API:', error);
    } finally {
      setAcceptQuest(null);
      await refresh();
    }
  };

  if (loadingFaculty && !quest) {
    return (
      <DashboardLayout>
        <div className="p-4 md:p-6 lg:p-8 text-center text-quest-textDim">
          Loading quest details...
        </div>
      </DashboardLayout>
    );
  }

  if (!quest) {
    return (
      <DashboardLayout>
        <div className="p-4 md:p-6 lg:p-8">
          <div className="p-12 rounded-xl bg-quest-card border border-quest-border text-center">
            <div className="w-16 h-16 rounded-2xl bg-quest-bg border border-quest-border flex items-center justify-center mx-auto mb-4">
              <i className="ri-error-warning-line text-2xl text-quest-textDim" />
            </div>
            <h3 className="text-lg font-bold text-quest-text mb-2">Quest Not Found</h3>
            <p className="text-sm text-quest-textMuted mb-4">
              This quest has vanished into the void or is loading from database.
            </p>
            <button
              onClick={() => navigate('/quests')}
              className="px-4 py-2 rounded-lg bg-quest-primary/10 border border-quest-primary/20 text-quest-primary text-sm font-semibold hover:bg-quest-primary/20 transition-all cursor-pointer"
            >
              Back to Quest Hub
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 lg:p-8 max-w-2xl mx-auto">
        <button
          onClick={() => navigate('/quests')}
          className="flex items-center gap-2 text-sm text-quest-textDim hover:text-quest-text transition-all mb-6 cursor-pointer"
        >
          <i className="ri-arrow-left-line" />
          Back to Quest Hub
        </button>

        {questInfo && (
          <QuestDetailPanel
            quest={quest as any}
            questInfo={questInfo as any}
            status={status}
            onAccept={() => handleAccept(quest)}
            onClose={() => navigate('/quests')}
          />
        )}

        <AcceptModal
          isOpen={!!acceptQuest}
          quest={acceptQuest}
          onConfirm={() => {
            if (acceptQuest) handleAccept(acceptQuest);
          }}
          onClose={() => setAcceptQuest(null)}
        />

        <CompletionModal
          isOpen={!!completeQuest}
          quest={completeQuest}
          onClose={() => setCompleteQuest(null)}
        />
      </div>
    </DashboardLayout>
  );
}