
import NextAuth from "next-auth"
import GoogleProvider from "next-auth/providers/google"

export const { handlers, signIn, signOut, auth } = NextAuth({
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            authorization: {
                params: {
                    access_type: "offline",
                    prompt: "consent",
                    response_type: "code",
                    scope: "openid email profile https://www.googleapis.com/auth/drive.file"
                }
            }
        }),
    ],
    pages: {
        error: "/auth/error",
    },
    callbacks: {
        async jwt({ token, account }) {
            // Initial sign in - preserve sub/name/email from existing token
            if (account) {
                return {
                    ...token,
                    accessToken: account.access_token,
                    expires_at: Math.floor(Date.now() / 1000 + (account.expires_in as number)),
                    refresh_token: account.refresh_token,
                }
            }

            // Return previous token if the access token has not expired yet
            // @ts-ignore
            if (Date.now() < token.expires_at * 1000) {
                return token
            }

            // Access token has expired, try to update it
            return await refreshAccessToken(token)
        },
        async session({ session, token }) {
            // @ts-ignore
            session.accessToken = token.accessToken
            // @ts-ignore
            session.error = token.error
            return session
        }
    }
})

async function refreshAccessToken(token: any) {
    try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 5000)

        const response = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
                client_id: process.env.GOOGLE_CLIENT_ID!,
                client_secret: process.env.GOOGLE_CLIENT_SECRET!,
                grant_type: "refresh_token",
                refresh_token: token.refresh_token,
            }),
            signal: controller.signal,
        }).finally(() => clearTimeout(timeout))

        const refreshedTokens = await response.json()

        if (!response.ok) {
            throw refreshedTokens
        }

        return {
            ...token,
            accessToken: refreshedTokens.access_token,
            expires_at: Math.floor(Date.now() / 1000 + refreshedTokens.expires_in),
            refresh_token: refreshedTokens.refresh_token ?? token.refresh_token, // Fall back to old refresh token
        }
    } catch (error) {
        console.log("Error refreshing access token", error)
        return {
            ...token,
            error: "RefreshAccessTokenError",
        }
    }
}
